/* Spectator View: the Twitch video of the match, layout E « vidéo d'abord, données sur demande » (short version of
 * Backlog/future-specs/UI-SPECTATOR-VIDEO.md, decided 2026-12-16).
 * - The channel comes with the match (match.video.channel, set by the scorer in the share sheet). Without a channel
 *   nothing here shows and the Spectator View is unchanged.
 * - Nothing is requested from Twitch before the spectator accepts the notice (remembered on the device).
 * - Video mode: the video is the main element; under it the « DERNIER POINT » card and the switches TIMELINE /
 *   MOMENTUM / GRAPH, whose panels are closed at the start. The set bar and the panels move into the video area and
 *   go back when the video is switched off (button VIDÉO of the header).
 * - While the player is shown, each new document waits the delay chosen on the device (6 s by default, 0 to 30 s)
 *   so that the score never shows a point before it is seen in the video.
 * Spec: docs/specs/UI-SPECTATOR-VIDEO.md. */
(function () {
  'use strict';
  var V = window.VolleyVideo,
    S = window.VolleySpectator;
  if (!V || !S) return;
  var t = window.VolleyI18n.t,
    esc = window.VolleyDom.esc;
  var CONSENT_KEY = window.VolleyDomain.STORAGE.videoConsent,
    DELAY_KEY = window.VolleyDomain.STORAGE.videoDelay,
    OFF_KEY = window.VolleyDomain.STORAGE.videoOff,
    PANELS_KEY = window.VolleyDomain.STORAGE.videoPanels,
    PANELS = ['timeline', 'momentum', 'graph'],
    PANEL_OF = { timeline: 'live-timeline', momentum: 'live-score', graph: 'live-graph' };

  function read(store, key, fallback) {
    try {
      var v = store.getItem(key);
      return v == null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }
  function write(store, key, value) {
    try {
      if (value == null) store.removeItem(key);
      else store.setItem(key, value);
    } catch (e) {
      /* private browsing: the choice lasts for the page */
    }
  }

  var state = {
      channel: '',
      on: false, // video mode (layout E)
      panels: [],
      delayS: V.clampDelay(read(localStorage, DELAY_KEY, V.DEFAULT_DELAY_S)),
      sheet: false,
    },
    queue = V.createDelay(0),
    timer = null,
    origSetLive = S.setLive,
    origSetArchive = S.setArchive,
    stage,
    frame,
    toggle,
    home = {}; // where the moved blocks come from: { el: [parent, nextSibling] }

  try {
    state.panels = JSON.parse(read(sessionStorage, PANELS_KEY, '[]')).filter(function (p) {
      return PANELS.indexOf(p) >= 0;
    });
  } catch (e) {
    state.panels = [];
  }

  function consented() {
    return read(localStorage, CONSENT_KEY, '') === '1';
  }
  function host() {
    return /^https?:$/.test(location.protocol) ? location.hostname : '';
  }
  // CONSENT_REQUIRED, LIVE (the player is shown), ERROR (the page has no web host: Twitch refuses the embed) or
  // DISABLED (no channel, or the video is switched off).
  function videoState() {
    if (!state.channel || !state.on) return 'DISABLED';
    if (!consented()) return 'CONSENT_REQUIRED';
    return host() ? 'LIVE' : 'ERROR';
  }
  function delaying() {
    return videoState() === 'LIVE' && state.delayS > 0;
  }

  // ------------------------------------------------------------------ the documents, through the presentation queue
  function schedule() {
    clearTimeout(timer);
    var wait = queue.next(Date.now());
    if (wait != null) timer = setTimeout(release, wait + 5);
  }
  function release() {
    var doc = queue.due(Date.now());
    if (doc) show(doc);
    schedule();
  }
  function show(doc) {
    var out = origSetLive.call(S, doc);
    renderSide();
    return out;
  }
  function syncQueue() {
    queue.setDelay(delaying() ? state.delayS * 1000 : 0);
    if (!delaying()) {
      var last = queue.flush();
      if (last) show(last);
    }
    schedule();
  }
  S.setLive = function (doc) {
    learn(doc);
    var now = queue.push(doc, Date.now());
    schedule();
    return now ? show(now) : S.getModel();
  };
  S.setArchive = function (doc) {
    var out = origSetArchive.call(S, doc);
    learn(doc);
    renderSide();
    return out;
  };

  // A document names the channel (or no longer does): the video appears or goes.
  function learn(doc) {
    var ch = V.channelOf(doc);
    if (ch === state.channel) return;
    state.channel = ch;
    state.on = !!ch && read(sessionStorage, OFF_KEY, '') !== '1';
    apply();
  }

  // ------------------------------------------------------------------ DOM
  function build() {
    var header = document.querySelector('.spectator-header');
    // The switch of the video is never in the header (its room is the brand's on a phone): next to the delay pill
    // while the video is on, at the end of the set bar while it is off.
    toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.id = 'videoToggle';
    toggle.className = 'video-toggle';
    toggle.hidden = true;
    toggle.addEventListener('click', function () {
      setOn(!state.on);
    });
    stage = document.createElement('section');
    stage.id = 'videoStage';
    stage.className = 'video-stage';
    stage.hidden = true;
    stage.setAttribute('aria-label', t('spectator.video.region'));
    stage.innerHTML =
      '<div class="video-main">' +
      '<div class="video-score" id="videoScore"></div>' +
      '<div class="video-frame" id="videoFrame"></div>' +
      '<div class="video-side">' +
      '<div class="video-tools"><button type="button" class="video-delay" id="videoDelay" hidden></button></div>' +
      '<div class="video-last" id="videoLast" aria-live="polite"></div>' +
      '<div class="video-switches" role="group" aria-label="' +
      esc(t('spectator.video.panels')) +
      '">' +
      PANELS.map(function (p) {
        return (
          '<button type="button" data-video-panel="' + p + '" aria-pressed="false">' + p.toUpperCase() + '</button>'
        );
      }).join('') +
      '</div><div class="video-wmn" id="videoWmn"></div></div></div>' +
      '<div class="video-panels" id="videoPanels"></div>' +
      '<div class="video-delay-sheet" id="videoDelaySheet" role="dialog" aria-labelledby="videoDelayTitle" hidden></div>';
    // After the frozen top block (UI-SPECTATOR-27), not inside it: the video scrolls with the page.
    (header.closest('.spectator-top') || header).insertAdjacentElement('afterend', stage);
    frame = stage.querySelector('#videoFrame');
    stage.addEventListener('click', onClick);
  }
  function onClick(e) {
    var el = e.target.closest('button,a');
    if (!el) return;
    if (el.dataset.videoPanel) return togglePanel(el.dataset.videoPanel);
    if (el.id === 'videoConsent') {
      write(localStorage, CONSENT_KEY, '1');
      return apply();
    }
    if (el.id === 'videoNotNow') return setOn(false);
    if (el.id === 'videoDelay') {
      state.sheet = !state.sheet;
      return renderSheet();
    }
    if (el.dataset.delayStep) return setDelay(state.delayS + Number(el.dataset.delayStep));
    if (el.id === 'videoDelayZero') return setDelay(0, true);
    if (el.id === 'videoDelayOk') {
      state.sheet = false;
      return renderSheet();
    }
  }
  function setOn(on) {
    state.on = !!on && !!state.channel;
    write(sessionStorage, OFF_KEY, state.on ? null : '1');
    apply();
  }
  function setDelay(s, close) {
    state.delayS = V.clampDelay(s);
    write(localStorage, DELAY_KEY, String(state.delayS));
    if (close) state.sheet = false;
    syncQueue();
    renderSide();
    renderSheet();
  }
  function togglePanel(p) {
    var i = state.panels.indexOf(p);
    if (i >= 0) state.panels.splice(i, 1);
    else state.panels.push(p);
    write(sessionStorage, PANELS_KEY, JSON.stringify(state.panels));
    applyPanels();
  }

  // The set bar and the panels move into the video area while the video is on, then go back to their place.
  function move(key, el, into) {
    if (!el) return;
    if (!home[key]) home[key] = [el.parentNode, el.nextSibling];
    into.appendChild(el);
  }
  function restore(key, el) {
    var k = home[key];
    if (!el || !k) return;
    k[0].insertBefore(el, k[1] && k[1].parentNode === k[0] ? k[1] : null);
    delete home[key];
  }
  function blocks() {
    return {
      livebar: document.querySelector('.spectator-livebar'),
      wmn: document.getElementById('wmnCard'),
      main: document.querySelector('#spectatorApp > main') || document.querySelector('main'),
    };
  }

  function apply() {
    var on = state.on && !!state.channel,
      b = blocks(),
      tools = stage.querySelector('.video-tools');
    toggle.hidden = !state.channel;
    toggle.setAttribute('aria-pressed', on ? 'true' : 'false');
    toggle.textContent = on ? t('spectator.video.hide') : t('spectator.video.showShort');
    toggle.setAttribute('aria-label', on ? t('spectator.video.hideLabel') : t('spectator.video.showLabel'));
    document.body.classList.toggle('video-on', on);
    if (window.VolleySpectatorParts && window.VolleySpectatorParts.refreshWmnText)
      window.VolleySpectatorParts.refreshWmnText();
    stage.hidden = !on;
    stage.dataset.videoState = videoState();
    if (on) tools.appendChild(toggle);
    else if (b.livebar) b.livebar.appendChild(toggle);
    if (on) {
      move('wmn', b.wmn, stage.querySelector('#videoWmn'));
      move('livebar', b.livebar, stage.querySelector('#videoPanels'));
      move('main', b.main, stage.querySelector('#videoPanels'));
    } else {
      // In page order from the end of each anchor: WMN goes back before its live region, then the set bar before WMN.
      restore('wmn', b.wmn);
      restore('livebar', b.livebar);
      restore('main', b.main);
      document.querySelectorAll('[data-panel]').forEach(function (p) {
        p.style.display = '';
      });
      // The tab chosen before comes back.
      var sel = document.querySelector('.spectator-nav [data-tab][aria-selected="true"]');
      if (sel) sel.click();
      frame.innerHTML = '';
    }
    if (on) renderFrame();
    applyPanels();
    syncQueue();
    renderSide();
    after();
  }
  // js/spectator-video-share.js (trusted spectator) adds its button, invitation and link after each render.
  function after() {
    if (S.video && S.video.afterRender) S.video.afterRender();
  }
  function applyPanels() {
    var on = document.body.classList.contains('video-on');
    stage.classList.toggle('panels-open', on && state.panels.length > 0);
    stage.querySelectorAll('[data-video-panel]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', state.panels.indexOf(btn.dataset.videoPanel) >= 0 ? 'true' : 'false');
    });
    if (!on) return;
    var wanted = state.panels.map(function (p) {
      return PANEL_OF[p];
    });
    document.querySelectorAll('[data-panel]').forEach(function (p) {
      var show = wanted.indexOf(p.dataset.panel) >= 0;
      p.hidden = !show;
      p.style.display = show ? '' : 'none';
    });
    if (S.refresh) S.refresh();
  }

  function renderFrame() {
    var st = videoState(),
      url = 'https://www.twitch.tv/' + encodeURIComponent(state.channel);
    stage.dataset.videoState = st;
    if (st === 'LIVE') {
      var src = V.playerUrl(state.channel, host()),
        iframe = frame.querySelector('iframe');
      if (iframe && iframe.getAttribute('src') === src) return;
      frame.innerHTML =
        '<iframe src="' +
        esc(src) +
        '" title="' +
        esc(t('spectator.video.playerTitle', { channel: state.channel })) +
        '" allowfullscreen scrolling="no" frameborder="0" allow="autoplay; fullscreen"></iframe>';
      return;
    }
    if (st === 'CONSENT_REQUIRED') {
      frame.innerHTML =
        '<div class="video-notice"><div><span class="video-notice-play" aria-hidden="true">▶</span><strong>' +
        esc(t('spectator.video.available')) +
        '</strong><p>' +
        esc(t('spectator.video.notice')) +
        '</p><button type="button" class="video-primary" id="videoConsent">' +
        esc(t('spectator.video.show')) +
        '</button><button type="button" class="video-secondary" id="videoNotNow">' +
        esc(t('spectator.video.notNow')) +
        '</button></div></div>';
      return;
    }
    frame.innerHTML =
      '<div class="video-notice"><div><strong>' +
      esc(t('spectator.video.unavailable')) +
      '</strong><p>' +
      esc(t('spectator.video.unavailableHint')) +
      '</p><a class="video-secondary" id="videoOpenTwitch" target="_blank" rel="noopener noreferrer" href="' +
      esc(url) +
      '">' +
      esc(t('spectator.video.openTwitch')) +
      '</a></div></div>';
  }

  function renderSide() {
    if (!stage || stage.hidden) return;
    var m = S.getModel && S.getModel(),
      delay = stage.querySelector('#videoDelay');
    delay.hidden = videoState() !== 'LIVE';
    delay.textContent = t('spectator.video.delayPill', { s: state.delayS });
    delay.setAttribute('aria-label', t('spectator.video.delayLabel', { s: state.delayS }));
    var score = stage.querySelector('#videoScore'),
      last = stage.querySelector('#videoLast');
    if (!m || m.noMatch) {
      score.innerHTML = '';
      last.innerHTML = '';
      return;
    }
    score.innerHTML =
      '<b>' +
      esc(m.homeName) +
      '</b><strong>' +
      esc(m.score.home) +
      ' : ' +
      esc(m.score.away) +
      '</strong><b>' +
      esc(m.awayName) +
      '</b><small>' +
      esc(t('spectator.video.setLine', { set: m.currentSet || 1, home: m.sets.home, away: m.sets.away })) +
      '</small>';
    var r = m.rallies && m.rallies[m.rallies.length - 1];
    if (!r || !r.winner) {
      last.innerHTML = '';
      return;
    }
    var e = r.event || {},
      // The action is named only for a point scored by a HOME player (the opponent's actions are not recorded).
      byPlayer = e.side === 'HOME' && e.outcome === 'point' && e.player,
      label = byPlayer ? e.label || '' : '',
      who = r.winner === 'HOME' ? m.homeName : m.awayName,
      num = byPlayer && e.player.number != null ? ' · n°' + e.player.number : '';
    last.innerHTML =
      '<span class="video-last-title">' +
      esc(t('spectator.video.lastPoint')) +
      '</span><b class="' +
      (r.winner === 'HOME' ? 'home' : 'away') +
      '">' +
      esc(who) +
      '</b><span class="video-last-action">' +
      esc(label + num) +
      '</span><strong>' +
      esc(r.homeScore + ':' + r.awayScore) +
      '</strong>';
  }
  function renderSheet() {
    var sheet = stage.querySelector('#videoDelaySheet');
    sheet.hidden = !state.sheet;
    if (!state.sheet) {
      if (sheetHold) sheetHold.release();
      sheetHold = null;
      return after();
    }
    sheet.innerHTML =
      '<h2 id="videoDelayTitle">' +
      esc(t('spectator.video.delayTitle')) +
      '</h2><p>' +
      esc(t('spectator.video.delayText')) +
      '</p><div class="video-stepper"><button type="button" data-delay-step="-1">−1 s</button><strong aria-live="polite">' +
      esc(state.delayS + ' s') +
      '</strong><button type="button" data-delay-step="1">+1 s</button></div><p class="video-delay-hint">' +
      esc(t('spectator.video.delayHint', { max: V.MAX_DELAY_S })) +
      '</p><div class="video-sheet-actions"><button type="button" class="video-primary" id="videoDelayOk">OK</button>' +
      '<button type="button" class="video-secondary" id="videoDelayZero">' +
      esc(t('spectator.video.delayZero')) +
      '</button></div>';
    // The delay sheet keeps the keyboard; Escape closes it and the focus goes back to « Retard ».
    if (!sheetHold)
      sheetHold = window.VolleyDom.holdFocus(
        function () {
          return stage.querySelector('#videoDelaySheet:not([hidden])');
        },
        function () {
          state.sheet = false;
          renderSheet();
        },
        {
          back: function () {
            return stage.querySelector('#videoDelay');
          },
        }
      );
    else sheetHold.refocus();
    after();
  }
  var sheetHold = null;

  build();
  // The document already loaded before this script (archive of the device, or the copy kept for a share link).
  var raw = window.VolleySpectatorParts && window.VolleySpectatorParts.state && window.VolleySpectatorParts.state.raw;
  if (raw) {
    queue.push(raw, Date.now());
    learn(raw);
  }
  S.video = {
    getState: videoState,
    getChannelName: function () {
      return state.channel;
    },
    getDelaySeconds: function () {
      return state.delayS;
    },
    waiting: function () {
      return queue.size();
    },
  };
})();
