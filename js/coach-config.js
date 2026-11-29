/* Volley Live Coach UI — configurator « Configurer la vue coach » (5 steps) and the configurable tab bar with its
   « PLUS » menu. One profile, saved on the device. Model: js/coach-config-model.js. Spec: docs/specs/UI-COACH-CONFIG.md. */
(function () {
  'use strict';
  var P = window.VolleyCoachParts,
    K = window.VolleyCoachConfig;
  if (!P || !K) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    esc = P.esc,
    content = P.content;
  var IMPORTANCE = ['ESSENTIAL', 'IMPORTANT', 'SECONDARY'];
  var IMP_ICON = { ESSENTIAL: '★', IMPORTANT: '●', SECONDARY: '○' };

  // ------------------------------------------------------------------ profile on the device
  // The configuration shown comes from the active profile, or the session change (UI-COACH-PROFILES).
  function readProfile() {
    return P.profiles ? P.profiles.effective() : null;
  }
  function configOf(draft) {
    return {
      needs: draft.needs,
      excluded: draft.excluded,
      includedManual: draft.includedManual,
      layoutMode: draft.layoutMode,
      order: draft.layoutMode === 'MANUAL' ? draft.order : null,
    };
  }
  function emptyDraft() {
    return { needs: {}, excluded: [], includedManual: [], layoutMode: 'AUTO_PRIORITY', order: null };
  }
  function clone(x) {
    return JSON.parse(JSON.stringify(x));
  }

  // ------------------------------------------------------------------ tab bar (spec -08 to -10, -21, -22)
  function label(id) {
    return id === 'live-court' ? 'LIVE COURT' : t(K.view(id).label);
  }
  // A view is offered as a tab when it can show something for the loaded data.
  function tabAvailable(id) {
    var d = C.data;
    if (!d || d.empty) return ['overview', 'live-court', 'rotations', 'players'].indexOf(id) >= 0;
    if (id === 'timeout') return !d.replay;
    if (id === 'insights') return true;
    if (id === 'set-summary') return !!(P.completedSets && P.completedSets().length);
    return true;
  }
  function configuredTabs() {
    return K.tabsOf(readProfile()).filter(tabAvailable);
  }
  function activeTab(tabs) {
    if (C.view === 'detail') return 'players';
    if (C.view === 'attack') return tabs.indexOf('attack') >= 0 ? 'attack' : 'players';
    if (C.view === 'config') return 'home';
    return C.view;
  }
  function tabButton(id, active, extra) {
    return (
      '<button type="button" data-coach-tab="' +
      id +
      '" role="tab" class="' +
      (extra || '') +
      (active ? ' active' : '') +
      '" aria-selected="' +
      active +
      '">' +
      esc(label(id)) +
      '</button>'
    );
  }
  function renderNav() {
    var nav = P.screen.querySelector('.coach-nav');
    if (!nav) return;
    var tabs = configuredTabs(),
      active = activeTab(tabs),
      width = nav.clientWidth || window.innerWidth,
      split = K.splitTabs(tabs, width, active),
      h =
        '<button type="button" data-coach-tab="home" role="tab" class="home-tab' +
        (active === 'home' ? ' active' : '') +
        '" aria-selected="' +
        (active === 'home') +
        '" aria-label="' +
        esc(t('coachHome.title')) +
        '"><span aria-hidden="true">⌂</span></button>' +
        split.visible
          .map(function (id) {
            return tabButton(
              id,
              id === active,
              id === 'set-summary' ? 'set-summary-tab' : id === 'timeout' ? 'timeout-tab' : ''
            );
          })
          .join('');
    if (split.more.length)
      h +=
        '<div class="cc-more"><button type="button" class="cc-more-toggle" data-coach-more aria-haspopup="true" aria-expanded="' +
        !!C.navMoreOpen +
        '">' +
        esc(t('coachConfig.more')) +
        ' ▾</button>' +
        (C.navMoreOpen
          ? '<div class="cc-more-menu" role="menu">' +
            split.more
              .map(function (id) {
                return (
                  '<button type="button" role="menuitem" data-coach-tab="' + id + '">' + esc(label(id)) + '</button>'
                );
              })
              .join('') +
            '</div>'
          : '') +
        '</div>';
    if (C.view === 'player-focus')
      h +=
        '<button type="button" data-coach-tab="player-focus" class="player-focus-tab active" role="tab" aria-selected="true">PLAYER FOCUS</button>';
    nav.innerHTML = h;
  }

  // ------------------------------------------------------------------ configurator
  function draft() {
    if (!C.configDraft) C.configDraft = clone(readProfile() || emptyDraft());
    return C.configDraft;
  }
  function recs() {
    return K.recommend(draft());
  }
  function needLabel(id) {
    return t(K.need(id).label);
  }
  function importanceButtons(id, current) {
    return (
      '<span class="cc-imp" role="group" aria-label="' +
      esc(t('coachConfig.importance')) +
      '">' +
      IMPORTANCE.map(function (imp) {
        return (
          '<button type="button" data-config-imp="' +
          id +
          ':' +
          imp +
          '" class="imp-' +
          imp.toLowerCase() +
          (current === imp ? ' active' : '') +
          '" aria-pressed="' +
          (current === imp) +
          '"><span aria-hidden="true">' +
          IMP_ICON[imp] +
          '</span> ' +
          esc(
            {
              ESSENTIAL: t('coachConfig.essential'),
              IMPORTANT: t('coachConfig.important'),
              SECONDARY: t('coachConfig.secondary'),
            }[imp]
          ) +
          '</button>'
        );
      }).join('') +
      '</span>'
    );
  }
  function stepNeeds() {
    var d = draft(),
      q = String(C.configSearch || '')
        .trim()
        .toLowerCase(),
      filter = C.configFilter || 'all',
      h =
        '<div class="cc-tools"><input type="search" class="cc-search" data-config-search placeholder="' +
        esc(t('coachConfig.search')) +
        '" aria-label="' +
        esc(t('coachConfig.search')) +
        '" value="' +
        esc(C.configSearch || '') +
        '"><div class="coach-filter-row" role="group" aria-label="' +
        esc(t('coachConfig.filter')) +
        '">' +
        [
          ['all', t('coachConfig.filterAll')],
          ['selected', t('coachConfig.filterSelected')],
          ['noview', t('coachConfig.filterNoView')],
        ]
          .map(function (f) {
            return (
              '<button type="button" data-config-filter="' +
              f[0] +
              '" class="' +
              (filter === f[0] ? 'active' : '') +
              '" aria-pressed="' +
              (filter === f[0]) +
              '">' +
              esc(f[1]) +
              '</button>'
            );
          })
          .join('') +
        '</div></div>';
    K.CATEGORIES.forEach(function (cat) {
      var rows = cat.needs.filter(function (n) {
          if (q && needLabel(n.id).toLowerCase().indexOf(q) < 0) return false;
          if (filter === 'selected' && !d.needs[n.id]) return false;
          if (filter === 'noview' && !K.needWithoutView(n)) return false;
          return true;
        }),
        count = cat.needs.filter(function (n) {
          return d.needs[n.id];
        }).length;
      if (!rows.length) return;
      h +=
        '<section class="coach-card cc-cat"><div class="cc-cat-head"><h3>' +
        esc(t(cat.label)) +
        '</h3><span class="cc-count">' +
        esc(t('coachConfig.selectedCount', { n: count })) +
        '</span>' +
        (count
          ? '<button type="button" class="cc-link" data-config-none="' +
            cat.id +
            '">' +
            esc(t('coachConfig.none')) +
            '</button>'
          : '') +
        '</div>' +
        rows
          .map(function (n) {
            var on = !!d.needs[n.id],
              noView = K.needWithoutView(n);
            return (
              '<div class="cc-need' +
              (on ? ' on' : '') +
              '"><button type="button" class="cc-check" role="checkbox" aria-checked="' +
              on +
              '" data-config-need="' +
              n.id +
              '"><span class="cc-box" aria-hidden="true">' +
              (on ? '✓' : '') +
              '</span><span>' +
              esc(needLabel(n.id)) +
              (noView ? ' <small class="cc-noview">' + esc(t('coachConfig.noViewYet')) + '</small>' : '') +
              '</span></button>' +
              (on ? importanceButtons(n.id, d.needs[n.id]) : '') +
              '</div>'
            );
          })
          .join('') +
        '</section>';
    });
    return h;
  }
  function stepPriorities() {
    var d = draft(),
      ids = Object.keys(d.needs);
    if (!ids.length) return '<p class="coach-empty">' + esc(t('coachConfig.noNeed')) + '</p>';
    var h = '';
    IMPORTANCE.forEach(function (imp) {
      var list = ids.filter(function (id) {
        return d.needs[id] === imp;
      });
      if (!list.length) return;
      h +=
        '<section class="coach-card cc-cat"><div class="cc-cat-head"><h3>' +
        IMP_ICON[imp] +
        ' ' +
        esc(
          {
            ESSENTIAL: t('coachConfig.essential'),
            IMPORTANT: t('coachConfig.important'),
            SECONDARY: t('coachConfig.secondary'),
          }[imp]
        ) +
        '</h3><span class="cc-count">' +
        list.length +
        '</span></div>' +
        list
          .map(function (id) {
            return (
              '<div class="cc-need on"><span class="cc-need-label">' +
              esc(needLabel(id)) +
              '</span>' +
              importanceButtons(id, imp) +
              '</div>'
            );
          })
          .join('') +
        '</section>';
    });
    return h;
  }
  function levelText(level) {
    return {
      high: t('coachConfig.levelHigh'),
      recommended: t('coachConfig.levelRecommended'),
      other: t('coachConfig.levelOther'),
      none: t('coachConfig.levelOther'),
    }[level];
  }
  function warnings(includedIds) {
    var d = draft(),
      h = '';
    K.uncoveredEssential(d, includedIds).forEach(function (id) {
      h += '<p class="cc-warning" role="note">⚠ ' + esc(t('coachConfig.uncovered', { need: needLabel(id) })) + '</p>';
    });
    if (includedIds.length >= K.CONFIG.manyViews)
      h += '<p class="cc-warning" role="note">⚠ ' + esc(t('coachConfig.manyViews')) + '</p>';
    return h;
  }
  function stepViews() {
    var d = draft(),
      list = recs(),
      inc = K.included(d, list),
      groups = [
        ['high', t('coachConfig.groupHigh')],
        ['recommended', t('coachConfig.groupRecommended')],
        ['other', t('coachConfig.groupOther')],
        ['future', t('coachConfig.groupFuture')],
      ],
      h = warnings(inc);
    groups.forEach(function (g) {
      var cards = list.filter(function (r) {
        if (g[0] === 'future') return !K.available(r.view);
        if (!K.available(r.view)) return false;
        return g[0] === 'other' ? r.level === 'other' || r.level === 'none' : r.level === g[0];
      });
      if (!cards.length) return;
      h +=
        '<h3 class="cc-group">' +
        esc(g[1]) +
        '</h3><div class="cc-views">' +
        cards
          .map(function (r) {
            var on = inc.indexOf(r.id) >= 0,
              future = !K.available(r.view);
            return (
              '<article class="coach-card cc-view' +
              (on ? ' on' : '') +
              (future ? ' future' : '') +
              '"><div class="cc-view-head"><strong>' +
              esc(label(r.id)) +
              '</strong><span class="cc-chip">' +
              esc(
                future
                  ? t('coachConfig.stateFuture')
                  : r.view.rule
                    ? t('coachConfig.stateDepends')
                    : t('coachConfig.stateAvailable')
              ) +
              '</span></div><p class="cc-level">' +
              esc(
                r.covered.length
                  ? levelText(r.level) + ' · ' + t('coachConfig.covers', { n: r.covered.length })
                  : t('coachConfig.coversNone')
              ) +
              '</p>' +
              (r.covered.length
                ? '<ul class="cc-covered">' +
                  r.covered
                    .map(function (id) {
                      return '<li>' + IMP_ICON[d.needs[id]] + ' ' + esc(needLabel(id)) + '</li>';
                    })
                    .join('') +
                  '</ul>'
                : '') +
              (future
                ? ''
                : '<button type="button" class="cc-toggle' +
                  (on ? ' on' : '') +
                  '" data-config-toggle="' +
                  r.id +
                  '" aria-pressed="' +
                  on +
                  '">' +
                  esc(on ? t('coachConfig.included') : t('coachConfig.excluded')) +
                  '</button>') +
              '</article>'
            );
          })
          .join('') +
        '</div>';
    });
    h +=
      '<button type="button" class="cc-link" data-config-reset-views>' +
      esc(t('coachConfig.backToRecommendation')) +
      '</button>';
    return h;
  }
  function stepLayout() {
    var d = draft(),
      list = recs(),
      ids = K.order(d, list),
      byId = {};
    list.forEach(function (r) {
      byId[r.id] = r;
    });
    if (!ids.length) return '<p class="coach-empty">' + esc(t('coachConfig.noView')) + '</p>';
    return (
      warnings(ids) +
      '<p class="cc-mode">' +
      esc(d.layoutMode === 'MANUAL' ? t('coachConfig.modeManual') : t('coachConfig.modeAuto')) +
      '</p><ol class="cc-order">' +
      ids
        .map(function (id, i) {
          var r = byId[id],
            move = function (dir, sym, text, disabled) {
              return (
                '<button type="button" data-config-move="' +
                id +
                ':' +
                dir +
                '" aria-label="' +
                esc(text + ' : ' + label(id)) +
                '"' +
                (disabled ? ' disabled' : '') +
                '>' +
                sym +
                '</button>'
              );
            };
          return (
            '<li><span class="cc-pos">' +
            (i + 1) +
            '</span><strong>' +
            esc(label(id)) +
            '</strong><span class="cc-prio">' +
            esc(t('coachConfig.priority', { n: K.tabPriority(r, d) })) +
            '</span><span class="cc-moves">' +
            move('start', '⇤', t('coachConfig.moveStart'), i === 0) +
            move('left', '←', t('coachConfig.moveLeft'), i === 0) +
            move('right', '→', t('coachConfig.moveRight'), i === ids.length - 1) +
            move('end', '⇥', t('coachConfig.moveEnd'), i === ids.length - 1) +
            '</span></li>'
          );
        })
        .join('') +
      '</ol>' +
      (d.layoutMode === 'MANUAL'
        ? '<button type="button" class="cc-link" data-config-auto>' + esc(t('coachConfig.reapply')) + '</button>'
        : '')
    );
  }
  function previewBar(ids, width, title) {
    var split = K.splitTabs(ids, width, ids[0]);
    return (
      '<div class="cc-preview"><h4>' +
      esc(title) +
      '</h4><div class="cc-bar"><span class="cc-pill home">⌂</span>' +
      split.visible
        .map(function (id) {
          return '<span class="cc-pill">' + esc(label(id)) + '</span>';
        })
        .join('') +
      (split.more.length ? '<span class="cc-pill more">' + esc(t('coachConfig.more')) + ' ▾</span>' : '') +
      '</div>' +
      (split.more.length
        ? '<p class="cc-more-list">' +
          esc(
            t('coachConfig.inMore', {
              list: split.more
                .map(function (id) {
                  return label(id);
                })
                .join(', '),
            })
          ) +
          '</p>'
        : '') +
      '</div>'
    );
  }
  function stepReview() {
    var d = draft(),
      list = recs(),
      ids = K.order(d, list),
      shown = ids.length ? ids : K.DEFAULT_ORDER,
      ticked = Object.keys(d.needs),
      byImp = function (imp) {
        return ticked.filter(function (id) {
          return d.needs[id] === imp;
        }).length;
      },
      excluded = list
        .filter(function (r) {
          return K.available(r.view) && ids.indexOf(r.id) < 0;
        })
        .map(function (r) {
          return label(r.id);
        }),
      uncovered = K.uncoveredEssential(d, ids);
    return (
      '<section class="coach-card cc-summary"><dl>' +
      '<dt>' +
      esc(t('coachConfig.sumNeeds')) +
      '</dt><dd>' +
      esc(
        t('coachConfig.sumNeedsValue', {
          n: ticked.length,
          e: byImp('ESSENTIAL'),
          i: byImp('IMPORTANT'),
          s: byImp('SECONDARY'),
        })
      ) +
      '</dd><dt>' +
      esc(t('coachConfig.sumIncluded')) +
      '</dt><dd>' +
      esc(
        ids.length
          ? ids
              .map(function (id) {
                return label(id);
              })
              .join(' · ')
          : t('coachConfig.defaultTabs')
      ) +
      '</dd><dt>' +
      esc(t('coachConfig.sumExcluded')) +
      '</dt><dd>' +
      esc(excluded.join(' · ') || '—') +
      '</dd><dt>' +
      esc(t('coachConfig.sumUncovered')) +
      '</dt><dd>' +
      esc(
        uncovered
          .map(function (id) {
            return needLabel(id);
          })
          .join(' · ') || '—'
      ) +
      '</dd></dl></section>' +
      previewBar(shown, 1180, t('coachConfig.previewLandscape')) +
      previewBar(shown, 820, t('coachConfig.previewPortrait')) +
      (C.profileMessage ? '<p class="cc-warning" role="status">' + esc(C.profileMessage.text) + '</p>' : '') +
      // Saving (UI-COACH-PROFILES-05): into the active profile (not a system one), as a new profile, or for this
      // session only; nothing overwrites a profile silently.
      '<div class="cc-final">' +
      (P.profiles && !P.profiles.isSystemActive()
        ? '<button type="button" class="cc-save" data-config-save="profile">' +
          esc(t('coachConfig.saveInto', { name: P.profiles.activeName() })) +
          '</button>'
        : '') +
      '<span class="cp-new"><input type="text" class="cc-search cp-input" data-config-name maxlength="40" placeholder="' +
      esc(t('coachConfig.newProfileName')) +
      '" aria-label="' +
      esc(t('coachConfig.newProfileName')) +
      '"><button type="button" class="' +
      (P.profiles && P.profiles.isSystemActive() ? 'cc-save' : 'ch-config') +
      '" data-config-save="new">' +
      esc(t('coachConfig.saveAsNew')) +
      '</button></span><button type="button" class="ch-config" data-config-save="session">' +
      esc(t('coachConfig.keepSession')) +
      '</button><button type="button" class="cc-link" data-config-default>' +
      esc(t('coachConfig.backToDefault')) +
      '</button></div>'
    );
  }

  var STEPS = [
    ['coachConfig.step1', stepNeeds],
    ['coachConfig.step2', stepPriorities],
    ['coachConfig.step3', stepViews],
    ['coachConfig.step4', stepLayout],
    ['coachConfig.step5', stepReview],
  ];
  function renderConfig() {
    var step = C.configStep || 1,
      h =
        '<div class="cc-head"><button type="button" class="at-back" data-config-cancel>‹ ' +
        esc(t('coachHome.title')) +
        '</button><h1 class="coach-title cc-title" tabindex="-1">' +
        esc(t('coachConfig.title')) +
        '<span class="dot">.</span></h1></div><ol class="cc-steps">' +
        STEPS.map(function (s, i) {
          return (
            '<li><button type="button" data-config-goto="' +
            (i + 1) +
            '" class="' +
            (step === i + 1 ? 'active' : step > i + 1 ? 'done' : '') +
            '"' +
            (step === i + 1 ? ' aria-current="step"' : '') +
            '><b>' +
            (i + 1) +
            '</b> ' +
            esc(t(s[0])) +
            '</button></li>'
          );
        }).join('') +
        '</ol><div class="cc-body">' +
        STEPS[step - 1][1]() +
        '</div><div class="cc-nav">' +
        (step > 1
          ? '<button type="button" data-config-goto="' +
            (step - 1) +
            '">‹ ' +
            esc(t('coachConfig.previous')) +
            '</button>'
          : '<span></span>') +
        (step < STEPS.length
          ? '<button type="button" class="cc-next" data-config-goto="' +
            (step + 1) +
            '">' +
            esc(t('coachConfig.next')) +
            ' ›</button>'
          : '') +
        '</div>';
    content.innerHTML = h;
  }

  // ------------------------------------------------------------------ events
  function moveTab(id, dir) {
    var d = draft(),
      ids = K.order(d, recs()),
      i = ids.indexOf(id);
    if (i < 0) return;
    ids.splice(i, 1);
    var j =
      dir === 'start'
        ? 0
        : dir === 'end'
          ? ids.length
          : dir === 'left'
            ? Math.max(0, i - 1)
            : Math.min(ids.length, i + 1);
    ids.splice(j, 0, id);
    d.layoutMode = 'MANUAL';
    d.order = ids;
  }
  // Returns true when the click was for the configurator or the « PLUS » menu.
  function handleClick(b) {
    var d;
    if (b.dataset.coachMore !== undefined) {
      C.navMoreOpen = !C.navMoreOpen;
      renderNav();
      return true;
    }
    if (b.dataset.configOpen !== undefined) {
      C.configDraft = null;
      C.configStep = 1;
      C.configSearch = '';
      C.configFilter = 'all';
      C.view = 'config';
      return 'render';
    }
    if (C.view !== 'config') return false;
    d = draft();
    if (b.dataset.configGoto) {
      C.configStep = +b.dataset.configGoto;
      return 'render-top';
    }
    if (b.dataset.configNeed) {
      var id = b.dataset.configNeed;
      if (d.needs[id]) delete d.needs[id];
      else d.needs[id] = 'IMPORTANT';
      return 'render-keep';
    }
    if (b.dataset.configImp) {
      var parts = b.dataset.configImp.split(':');
      d.needs[parts[0]] = parts[1];
      return 'render-keep';
    }
    if (b.dataset.configNone) {
      K.CATEGORIES.filter(function (c) {
        return c.id === b.dataset.configNone;
      })[0].needs.forEach(function (n) {
        delete d.needs[n.id];
      });
      return 'render-keep';
    }
    if (b.dataset.configFilter) {
      C.configFilter = b.dataset.configFilter;
      return 'render-keep';
    }
    if (b.dataset.configToggle) {
      var v = b.dataset.configToggle,
        inc = K.included(d, recs()).indexOf(v) >= 0;
      d.excluded = d.excluded.filter(function (x) {
        return x !== v;
      });
      d.includedManual = d.includedManual.filter(function (x) {
        return x !== v;
      });
      if (inc) d.excluded.push(v);
      else d.includedManual.push(v);
      return 'render-keep';
    }
    if (b.dataset.configResetViews !== undefined) {
      d.excluded = [];
      d.includedManual = [];
      return 'render-keep';
    }
    if (b.dataset.configMove) {
      var m = b.dataset.configMove.split(':');
      moveTab(m[0], m[1]);
      return 'render-keep';
    }
    if (b.dataset.configAuto !== undefined) {
      d.layoutMode = 'AUTO_PRIORITY';
      d.order = null;
      return 'render-keep';
    }
    if (b.dataset.configSave !== undefined) {
      var name = content.querySelector('[data-config-name]');
      if (!P.profiles.saveConfig(b.dataset.configSave || 'profile', configOf(d), name && name.value.trim())) {
        C.configStep = 5;
        return 'render-keep';
      }
      C.configDraft = null;
      C.view = 'home';
      return 'render-top';
    }
    if (b.dataset.configDefault !== undefined) {
      P.profiles.backToDefault();
      C.configDraft = null;
      C.view = 'home';
      return 'render-top';
    }
    if (b.dataset.configCancel !== undefined) {
      C.configDraft = null;
      C.view = 'home';
      return 'render-top';
    }
    return false;
  }

  P.renderNav = renderNav;
  P.renderConfig = renderConfig;
  P.configClick = handleClick;
  P.configuredTabs = configuredTabs;
})();
