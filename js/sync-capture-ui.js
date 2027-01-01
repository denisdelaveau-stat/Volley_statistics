/* State of the synchronization inside the capture screen (slice A2): a coloured dot on the ball of the header and, only
 * when something needs attention, a thin banner under the header. Reads window.VolleySyncStatus (js/sync-capture.js);
 * a local match shows nothing. The capture header is built later by runtime-input.js, so the dot is (re)attached on
 * every state change and when the DOM changes.
 * Spec: docs/specs/SYS-SHARE.md, SYS-SERVER. */
(function () {
  'use strict';
  var t = window.VolleyI18n.t,
    esc = window.VolleyDom.esc;
  var bubbleOpen = false;
  var teamSeen = false; // the notice of a team that is not given is closed by a tap (UI-ADMIN-60)

  function tone(s) {
    if (s.check || s.state === 'CONFLICT' || s.state === 'OFFLINE') return 'bad';
    if (s.state === 'DEGRADED' || s.pending) return 'warn';
    return 'ok';
  }
  // The banner only appears when the coach may need to react (or at least should know the events are waiting).
  function banner(s) {
    if (s.check) return { tone: 'bad', text: t('capture.sync.check'), hint: t('capture.sync.checkHint') };
    if (s.state === 'CONFLICT') return { tone: 'bad', text: t('capture.sync.conflict'), hint: t('capture.sync.tap') };
    if (s.state === 'OFFLINE')
      return { tone: 'bad', text: t('capture.sync.offline', { n: s.pending }), hint: t('capture.sync.offlineHint') };
    if (s.state === 'DEGRADED')
      return { tone: 'warn', text: t('capture.sync.retry', { n: s.pending }), hint: t('capture.sync.retryHint') };
    if (s.teamNotGiven && !teamSeen)
      return { tone: 'warn', text: t('capture.sync.teamNotGiven'), hint: t('capture.sync.teamNotGivenHint') };
    return null;
  }
  function detail(s) {
    var A = window.VolleyAccount,
      st = A && A.state ? A.state() : {},
      lines = [
        '<b>' + esc(t('capture.sync.title')) + '</b>',
        esc(t('capture.sync.pending', { n: s.pending })),
        esc(
          s.check
            ? t('capture.sync.check')
            : s.state === 'CONFLICT'
              ? t('capture.sync.conflict')
              : s.state === 'OFFLINE'
                ? t('home.sync.offline', { n: s.pending })
                : s.state === 'DEGRADED'
                  ? t('home.sync.retry', { n: s.pending })
                  : t('home.sync.ok')
        ),
      ];
    if (s.lastSyncAt) {
      lines.push(esc(t('capture.sync.last', { time: window.VolleyDomain.hhmm(s.lastSyncAt) })));
    }
    if (st.email) lines.push(esc(t('capture.sync.account', { email: st.email })));
    return (
      lines.join('<br>') +
      '<button type="button" class="sync-bubble-share" data-sync-share>🔗 ' +
      esc(t('share.captureButton')) +
      '</button>'
    );
  }
  function clear() {
    ['syncDot', 'syncBanner', 'syncBubble'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.remove();
    });
  }
  function render() {
    draw();
    // The banner of the live on the page of a club sits under this one (js/supporter-live.js).
    if (window.VolleySupporterLive) window.VolleySupporterLive.render();
  }
  function draw() {
    // The « Partager » line of the options panel only exists for a synchronized match.
    var onShare = window.VolleySyncStatus && window.VolleySyncStatus.active;
    document.querySelectorAll('[data-runtime-share]').forEach(function (b) {
      b.hidden = !onShare;
    });
    var s = window.VolleySyncStatus,
      head = document.querySelector('#capturePanel > .capture-head'),
      meta = head && head.querySelector('.runtime-head-meta'); // the dot sits before « Sets » (passe 1.0, S06)
    if (!s || !s.active || !head || !meta) return clear();
    var tn = tone(s),
      dot = document.getElementById('syncDot');
    if (!dot) {
      dot = document.createElement('button');
      dot.type = 'button';
      dot.id = 'syncDot';
      dot.className = 'sync-dot';
      meta.insertBefore(dot, meta.firstChild);
    }
    dot.setAttribute('data-tone', tn);
    dot.setAttribute('aria-label', t('capture.sync.title'));
    var b = banner(s),
      bar = document.getElementById('syncBanner');
    if (!b) {
      if (bar) bar.remove();
    } else {
      if (!bar) {
        bar = document.createElement('button');
        bar.type = 'button';
        bar.id = 'syncBanner';
        bar.className = 'sync-banner';
        head.insertAdjacentElement('afterend', bar);
      }
      bar.setAttribute('data-tone', b.tone);
      bar.innerHTML = '<i aria-hidden="true"></i><span>' + esc(b.text) + '</span><small>' + esc(b.hint) + '</small>';
    }
    var bubble = document.getElementById('syncBubble');
    if (bubbleOpen) {
      if (!bubble) {
        bubble = document.createElement('div');
        bubble.id = 'syncBubble';
        bubble.className = 'sync-bubble';
        bubble.setAttribute('role', 'status');
        document.body.appendChild(bubble);
      }
      bubble.innerHTML = detail(s);
    } else if (bubble) bubble.remove();
  }
  // Share the match being recorded: the same sheet as the library (js/sync-share.js).
  function openShare() {
    var info = window.VolleySyncCapture && window.VolleySyncCapture.matchInfo();
    if (info && window.VolleyShare) window.VolleyShare.open(info.id, info.title);
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-sync-share],[data-runtime-share]')) {
      bubbleOpen = false;
      render();
      return openShare();
    }
    var hit = e.target.closest && e.target.closest('#syncDot,#syncBanner');
    if (hit && hit.id === 'syncBanner' && window.VolleySyncStatus && window.VolleySyncStatus.teamNotGiven)
      teamSeen = true;
    if (hit) {
      bubbleOpen = !bubbleOpen;
      return render();
    }
    if (bubbleOpen && !(e.target.closest && e.target.closest('#syncBubble'))) {
      bubbleOpen = false;
      render();
    }
  });
  window.addEventListener('volleylive:sync-state', render);
  // The header is built by runtime-input.js after this script: follow the DOM until it exists, then on later rebuilds.
  var scheduled = false;
  new MutationObserver(function () {
    if (scheduled || !window.VolleySyncStatus || !window.VolleySyncStatus.active) return;
    var meta = document.querySelector('#capturePanel > .capture-head .runtime-head-meta');
    if (!meta || meta.querySelector('#syncDot')) return; // header not built yet, or the dot is already there
    scheduled = true;
    setTimeout(function () {
      scheduled = false;
      render();
    }, 0);
  }).observe(document.documentElement, { childList: true, subtree: true });
  window.VolleyCaptureSyncUi = { render: render };
})();
