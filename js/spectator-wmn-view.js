/* What Matters Now (« Ce qui compte maintenant »), the card of the shell: one insight below the set bar, on every tab.
 * Variant D: an ordinary insight is a single quiet line; a set or match point becomes a large amber banner.
 * Shown for the live set only; never changes the tab, the scroll or the focus by itself, plays no sound.
 * Spec: docs/specs/UI-SPECTATOR.md (UI-SPECTATOR-16; what is not built yet: Backlog/APRES-1.0.md). */
(function () {
  'use strict';
  var t = window.VolleyI18n.t;
  var P = window.VolleySpectatorParts;
  var W = window.VolleyWmn;
  if (!P || !W) return;
  var $ = P.$,
    esc = P.esc;
  var cfg = W.config((window.VolleySpectatorConfig || {}).insights);
  var policy = W.policy(cfg),
    timer = null,
    lastHtml = '',
    announced = null,
    whyOpen = {};
  // Focus does not exist in the Spectator View: a rotation falls back to TIMELINE, a team metric to SCORES (-45).
  var TAB = { MOMENTUM: 'live-score', SCORE_EVOLUTION: 'live-graph', TIMELINE: 'live-timeline' };
  function tabOf(i) {
    if (i.targetView === 'FOCUS') return i.type === 'ROTATION_TO_WATCH' ? 'live-timeline' : 'live-score';
    return TAB[i.targetView] || 'live-timeline';
  }
  var ENABLED_KEY = window.VolleyDomain.STORAGE.spectatorInsightsEnabled;

  // The switch « REPÈRES ON / OFF » (UI-SPECTATOR-NOW-72, -73, -76): on by default, kept on the device; anything but
  // 'false' reads as on.
  function enabled() {
    try {
      return localStorage.getItem(ENABLED_KEY) !== 'false';
    } catch (e) {
      return true;
    }
  }
  // The « Info » check box, beside « Son » and « Anim. » (user request 2026-12-28; was the button « REPÈRES ON »).
  function renderToggle() {
    var box = $('wmnToggle'),
      label = $('infoCheck');
    if (!box) return;
    var on = enabled();
    box.checked = on;
    if (label) label.title = t(on ? 'spectator.wmn.infoOn' : 'spectator.wmn.infoOff');
  }

  function now() {
    return Date.now();
  }
  function ev(insight, metric) {
    var item = (insight.evidence || []).filter(function (e) {
      return e.metric === metric;
    })[0];
    return item ? item.value : null;
  }
  // « #n Nom », « Joueur HOME » when the name is missing (UI-SPECTATOR-NOW-68). With the video on, the number only
  // (UI-SPECTATOR-VIDEO: no player name in the video view).
  function playerName(i) {
    var name = ev(i, 'name'),
      number = ev(i, 'number');
    if (document.body.classList.contains('video-on') && number != null) return '#' + number;
    return name ? '#' + number + ' ' + name : t('spectator.wmn.homePlayer');
  }
  function label(i) {
    return t('spectator.wmn.type.' + (i.type === 'CRITICAL_SCORE' ? ev(i, 'point') : i.type));
  }
  // The text is rebuilt from the evidence only (UI-SPECTATOR-NOW-39, -41, -65).
  function message(i) {
    var team = i.team;
    if (i.type === 'MOMENTUM_SHIFT')
      return t('spectator.wmn.msg.MOMENTUM_SHIFT', { team: team, won: ev(i, 'won'), window: ev(i, 'window') });
    if (i.type === 'SERVICE_RUN') return t('spectator.wmn.msg.SERVICE_RUN', { team: team, run: ev(i, 'run') });
    if (i.type === 'ROTATION_TO_WATCH') {
      var d = ev(i, 'differential');
      return t('spectator.wmn.msg.ROTATION_TO_WATCH', { rotation: ev(i, 'rotation'), diff: (d > 0 ? '+' : '') + d });
    }
    if (i.type === 'PLAYER_HOT_STRETCH')
      return t('spectator.wmn.msg.PLAYER_HOT_STRETCH', {
        player: playerName(i),
        points: ev(i, 'points'),
        attacks: ev(i, 'attacks'),
      });
    if (i.type === 'PERFORMANCE_CHANGE')
      return t('spectator.wmn.msg.PERFORMANCE_CHANGE', { before: ev(i, 'before'), now: ev(i, 'now') });
    var mine = team === 'HOME' ? ev(i, 'homeScore') : ev(i, 'awayScore'),
      theirs = team === 'HOME' ? ev(i, 'awayScore') : ev(i, 'homeScore');
    if (i.type === 'COMEBACK')
      return t(ev(i, 'tied') ? 'spectator.wmn.msg.comebackTied' : 'spectator.wmn.msg.comebackAhead', {
        team: team,
        deficit: ev(i, 'deficit'),
        for: mine,
        against: theirs,
      });
    if (i.type === 'LEAD_CHANGE') return t('spectator.wmn.msg.LEAD_CHANGE', { team: team, for: mine, against: theirs });
    var chase = ev(i, 'flowTeam') !== team;
    return t(chase ? 'spectator.wmn.msg.critChase' : 'spectator.wmn.msg.critLead', {
      team: team,
      lead: ev(i, 'leadScore'),
      trail: ev(i, 'trailScore'),
      chaser: ev(i, 'flowTeam'),
      won: ev(i, 'flowWon'),
      k: ev(i, 'flowWindow'),
    });
  }
  function dots(sequence) {
    var s = String(sequence || '');
    if (!s) return '';
    var home = s.split('').filter(function (c) {
      return c === 'H';
    }).length;
    var aria = t('spectator.wmn.ev.points', { k: s.length }) + ' : ' + s.split('').join(' ');
    return (
      '<span class="wmn-ev"><span>' +
      esc(t('spectator.wmn.ev.points', { k: s.length })) +
      '</span><span class="wmn-dots" role="img" aria-label="' +
      esc(aria) +
      '">' +
      s
        .split('')
        .map(function (c) {
          return '<i class="' + (c === 'H' ? 'home' : 'away') + '">' + c + '</i>';
        })
        .join('') +
      '</span></span><span class="wmn-ev"><b>' +
      home +
      '</b> ' +
      esc(t('spectator.wmn.ev.forTeam', { n: '', team: 'HOME' }).trim()) +
      '</span><span class="wmn-ev"><b>' +
      (s.length - home) +
      '</b> ' +
      esc(t('spectator.wmn.ev.forTeam', { n: '', team: 'AWAY' }).trim()) +
      '</span>'
    );
  }
  function evidenceHtml(i) {
    var html = dots(ev(i, 'sequence'));
    if (i.type === 'MOMENTUM_SHIFT' && ev(i, 'streak') > 1)
      html +=
        '<span class="wmn-ev">' +
        esc(t('spectator.wmn.ev.streak', { n: ev(i, 'streak'), team: ev(i, 'streakTeam') })) +
        '</span>';
    if (i.type === 'SERVICE_RUN')
      html += '<span class="wmn-ev">' + esc(t('spectator.wmn.ev.run', { n: ev(i, 'run') })) + '</span>';
    if (i.type === 'COMEBACK')
      html += '<span class="wmn-ev">' + esc(t('spectator.wmn.ev.deficit', { n: ev(i, 'deficit') })) + '</span>';
    if (i.type === 'ROTATION_TO_WATCH')
      html +=
        '<span class="wmn-ev">' +
        esc(t('spectator.wmn.ev.rotation', { rotation: ev(i, 'rotation'), won: ev(i, 'won'), lost: ev(i, 'lost') })) +
        '</span>';
    if (i.type === 'PLAYER_HOT_STRETCH')
      html +=
        '<span class="wmn-ev">' +
        esc(t('spectator.wmn.ev.attacks', { points: ev(i, 'points'), attacks: ev(i, 'attacks') })) +
        '</span>';
    if (i.type === 'PERFORMANCE_CHANGE')
      html +=
        '<span class="wmn-ev">' +
        esc(t('spectator.wmn.ev.receptionBefore', { pct: ev(i, 'before'), n: ev(i, 'beforeCount') })) +
        '</span><span class="wmn-ev">' +
        esc(t('spectator.wmn.ev.receptionNow', { pct: ev(i, 'now'), n: ev(i, 'nowCount') })) +
        '</span>';
    return html;
  }
  function cardHtml(i) {
    var open = !!whyOpen[i.id];
    return (
      '<div class="wmn-line">' +
      '<span class="wmn-type" id="wmnType"><i aria-hidden="true">' +
      (i.priority === 'CRITICAL' ? '●' : '▲') +
      '</i> ' +
      esc(label(i)) +
      '</span><span class="wmn-msg" id="wmnMessage">' +
      esc(message(i)) +
      '</span><span class="wmn-actions"><button type="button" class="wmn-act" data-wmn-open>' +
      esc(t('spectator.wmn.open')) +
      '</button><button type="button" class="wmn-act" id="wmnWhy" aria-expanded="' +
      open +
      '" aria-controls="wmnEvidence">' +
      esc(t('spectator.wmn.why')) +
      '</button><button type="button" class="wmn-x" id="wmnDismiss" aria-label="' +
      esc(t('spectator.wmn.dismiss')) +
      '" title="' +
      esc(t('spectator.wmn.dismiss')) +
      '">✕</button></span></div>' +
      '<div class="wmn-evidence" id="wmnEvidence"' +
      (open ? '' : ' hidden') +
      '>' +
      evidenceHtml(i) +
      '</div>'
    );
  }
  // The live set only (UI-SPECTATOR-NOW-51): not in replay of another set, without archive or once the match is over.
  function inputOf(m) {
    if (!m || m.noMatch || m.finished || m.status !== 'IN_PROGRESS' || m.currentSet !== m.liveSet) return null;
    return { set: m.currentSet, rallies: m.rallies, setsWon: m.sets, rules: m.rules, history: m.history || [] };
  }
  function show(insight) {
    var card = $('wmnCard');
    if (!card) return;
    if (!insight) {
      card.hidden = true;
      card.removeAttribute('data-insight-id');
      lastHtml = '';
      return;
    }
    var html = cardHtml(insight);
    card.dataset.type = insight.type;
    card.dataset.priority = insight.priority;
    card.dataset.insightId = insight.id;
    if (html !== lastHtml) {
      card.innerHTML = html;
      lastHtml = html;
    }
    card.hidden = false;
    // Announced once per instance, with its type and message (UI-SPECTATOR-NOW-89).
    if (announced !== insight.id) {
      announced = insight.id;
      $('wmnAnnounce').textContent = label(insight) + '. ' + message(insight);
    }
  }
  function schedule() {
    clearTimeout(timer);
    var at = policy.nextCheck(now());
    if (at != null) timer = setTimeout(update, Math.max(50, at - now() + 20));
  }
  function update() {
    var model = P.state.model,
      input = enabled() ? inputOf(model) : null; // switched off: no card and no detector runs (-73)
    if (!input) {
      clearTimeout(timer);
      show(null);
      return;
    }
    show(policy.step(W.detect(input, cfg), now()));
    schedule();
  }
  function bind() {
    var card = $('wmnCard');
    if (!card || card.dataset.bound) return;
    card.dataset.bound = '1';
    var toggle = $('wmnToggle');
    if (toggle)
      toggle.addEventListener('change', function () {
        try {
          localStorage.setItem(ENABLED_KEY, toggle.checked ? 'true' : 'false');
        } catch (e) {}
        renderToggle();
        update(); // switched on again: starts from the current points, nothing held meanwhile is shown late
      });
    card.addEventListener('click', function (e) {
      var current = policy.current();
      if (!current) return;
      if (e.target.closest('[data-wmn-open]')) {
        // A spectator's own choice: open the view that gives more detail (UI-SPECTATOR-NOW-43, -45).
        if (current.targetView === 'PLAYER' && P.openFollowPlayer) {
          P.openFollowPlayer(String(current.targetContext.number)); // the player in FOLLOW (UI-SPECTATOR-FOLLOW)
          return;
        }
        var tab = document.querySelector('[data-tab="' + tabOf(current) + '"]');
        if (tab) tab.click();
      } else if (e.target.closest('#wmnWhy')) {
        whyOpen[current.id] = !whyOpen[current.id];
        show(current);
      } else if (e.target.closest('#wmnDismiss')) {
        policy.dismiss(current.id);
        update();
      }
    });
  }

  // The video switched on or off: the same card, its text rebuilt (with or without the player name).
  P.refreshWmnText = function () {
    if (!$('wmnCard') || $('wmnCard').hidden) return;
    show(policy.current());
  };

  P.renderWmn = function () {
    bind();
    renderToggle();
    update();
  };
})();
