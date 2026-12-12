/* Share a synchronized match by link (slice A3a, SYS-SHARE-08, -11). The sheet creates a link (valid one month), shows
 * it ONCE (the server keeps only its hash), lists the links still working and revokes one on request.
 * The link opens the Spectator View without an account: « spectator.html#share=TOKEN&p=PROJECT&k=PUBLISHABLE_KEY ». */
(function () {
  'use strict';
  var t = window.VolleyI18n.t,
    esc = window.VolleyDom.esc;
  var current = null; // { matchId, title, links, created, confirm, message, busy }

  function lib() {
    return window.VolleySyncLibrary;
  }
  // The token stays after the « # » (never sent to a web server); the project and the PUBLIC key let a device without
  // configuration reach the server.
  function buildLink(token, location, cfg, kind) {
    var base =
        String(location)
          .split('#')[0]
          .replace(/[^/]*$/, '') + 'spectator.html',
      m = /^https:\/\/([a-z0-9]+)\.supabase\.co\/?$/.exec((cfg && cfg.url) || '');
    return (
      base + (kind === 'CLUB' ? '#club=' : '#share=') + token + (m && cfg.key ? '&p=' + m[1] + '&k=' + cfg.key : '')
    );
  }
  function dateText(iso) {
    var d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString(window.VolleyI18n.lang ? window.VolleyI18n.lang() : undefined);
  }
  function dialog() {
    var d = document.getElementById('matchShareDialog');
    if (d) return d;
    d = document.createElement('dialog');
    d.id = 'matchShareDialog';
    d.className = 'match-hub-dialog library-info-sheet';
    d.setAttribute('aria-labelledby', 'matchShareTitle');
    document.body.appendChild(d);
    d.addEventListener('click', onClick);
    return d;
  }
  function html() {
    var c = current,
      h =
        '<div class="mh-dialog-inner"><div class="library-info-handle" aria-hidden="true"></div><h2 id="matchShareTitle">' +
        esc(t(c.kind === 'CLUB' ? 'share.clubTitle' : 'share.title')) +
        '</h2><p class="share-match">' +
        esc(c.title) +
        '</p>';
    if (c.created) {
      h +=
        '<div class="share-link" data-share-link>' +
        esc(c.created.url) +
        '</div><p class="share-warn">' +
        esc(c.kind === 'CLUB' ? t('share.onceClub') : t('share.once', { date: dateText(c.created.expiresAt) })) +
        '</p><div class="share-actions"><button type="button" class="mh-primary" data-share-copy>' +
        esc(t('share.copy')) +
        '</button>' +
        (navigator.share ? '<button type="button" data-share-send>' + esc(t('share.send')) + '</button>' : '') +
        '</div>';
    } else {
      h +=
        '<div class="share-actions"><button type="button" class="mh-primary" data-share-create' +
        (c.busy ? ' disabled' : '') +
        '>' +
        esc(t(c.kind === 'CLUB' ? 'share.createClub' : 'share.create')) +
        '</button></div>';
    }
    h += '<p class="share-msg" role="status" aria-live="polite">' + esc(c.message || '') + '</p>';
    h +=
      '<h3 class="share-sub">' +
      esc(t('share.active', { n: c.links ? c.links.length : 0 })) +
      '</h3><ul class="share-list" data-share-list>';
    (c.links || []).forEach(function (l) {
      h +=
        '<li><span>' +
        esc(
          l.expiresAt
            ? t('share.created', { created: dateText(l.createdAt), expires: dateText(l.expiresAt) })
            : t('share.createdNoExpiry', { created: dateText(l.createdAt) })
        ) +
        '</span>';
      if (c.confirm === l.id)
        h +=
          '<span class="share-confirm">' +
          esc(t(c.kind === 'CLUB' ? 'share.confirmRevokeClub' : 'share.confirmRevoke')) +
          ' <button type="button" data-share-revoke-yes="' +
          esc(l.id) +
          '">' +
          esc(t('share.revoke')) +
          '</button> <button type="button" data-share-revoke-no>' +
          esc(t('common.cancel')) +
          '</button></span>';
      else
        h +=
          '<button type="button" class="share-revoke" data-share-revoke="' +
          esc(l.id) +
          '">' +
          esc(t('share.revoke')) +
          '</button>';
      h += '</li>';
    });
    h +=
      '</ul><div class="mh-dialog-actions"><button type="button" class="mh-primary" data-share-close>' +
      esc(t('common.close')) +
      '</button></div></div>';
    return h;
  }
  function draw() {
    if (current) dialog().innerHTML = html();
  }
  function reload() {
    var kind = current.kind;
    return (kind === 'CLUB' ? lib().listClubLinks(current.matchId) : lib().listLinks(current.matchId)).then(
      function (r) {
        if (!current) return;
        if (r.ok) current.links = r.links;
        else current.message = t('share.error', { reason: r.error });
        draw();
      }
    );
  }
  function create() {
    if (current.busy) return;
    current.busy = true;
    current.message = '';
    draw();
    var kind = current.kind;
    (kind === 'CLUB' ? lib().createClubLink(current.matchId) : lib().createLink(current.matchId)).then(function (r) {
      if (!current) return;
      current.busy = false;
      if (!r.ok) {
        current.message = t('share.error', { reason: r.error });
        return draw();
      }
      var expires = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
      current.created = {
        url: buildLink(r.token, window.location.href, window.VolleySyncConfig, kind),
        expiresAt: kind === 'CLUB' ? null : expires,
      };
      draw();
      return reload();
    });
  }
  function copy() {
    var url = current.created.url,
      done = function () {
        current.message = t('share.copied');
        draw();
      };
    if (navigator.clipboard && navigator.clipboard.writeText)
      navigator.clipboard.writeText(url).then(done, function () {
        selectLink();
      });
    else selectLink();
  }
  // No clipboard (insecure context, old browser): the link is selected so that the user copies it by hand.
  function selectLink() {
    var el = document.querySelector('#matchShareDialog [data-share-link]');
    if (!el || !window.getSelection) return;
    var range = document.createRange();
    range.selectNodeContents(el);
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
    current.message = t('share.copyByHand');
    var msg = document.querySelector('#matchShareDialog .share-msg');
    if (msg) msg.textContent = current.message;
  }
  function revoke(id) {
    lib()
      .revokeLink(id)
      .then(function (r) {
        if (!current) return;
        current.confirm = null;
        current.message = r.ok ? t('share.revoked') : t('share.error', { reason: r.error });
        draw();
        return reload();
      });
  }
  function onClick(e) {
    var el = e.target.closest && e.target.closest('button');
    if (!el || !current || el.disabled) return;
    if (el.hasAttribute('data-share-create')) create();
    else if (el.hasAttribute('data-share-copy')) copy();
    else if (el.hasAttribute('data-share-send'))
      navigator.share({ title: current.title, url: current.created.url }).catch(function () {
        /* cancelled by the user */
      });
    else if (el.hasAttribute('data-share-revoke')) {
      current.confirm = el.getAttribute('data-share-revoke');
      draw();
    } else if (el.hasAttribute('data-share-revoke-no')) {
      current.confirm = null;
      draw();
    } else if (el.hasAttribute('data-share-revoke-yes')) revoke(el.getAttribute('data-share-revoke-yes'));
    else if (el.hasAttribute('data-share-close')) {
      var d = dialog();
      current = null; // the link shown once is forgotten with the sheet
      d.innerHTML = '';
      if (d.close) d.close();
      else d.removeAttribute('open');
    }
  }
  // matchId: id of the match on the server; title: its name.
  function open(matchId, title, kind) {
    if (!lib()) return;
    current = {
      kind: kind === 'CLUB' ? 'CLUB' : 'MATCH',
      matchId: matchId,
      title: title || '',
      links: [],
      created: null,
      confirm: null,
      message: '',
      busy: false,
    };
    var d = dialog();
    draw();
    if (typeof d.showModal === 'function') {
      if (!d.open) d.showModal();
    } else d.setAttribute('open', '');
    d.addEventListener(
      'close',
      function () {
        current = null;
      },
      { once: true }
    );
    reload();
  }
  // The club link: id = the club (slice A3c).
  function openClub(clubId, title) {
    open(clubId, title, 'CLUB');
  }
  window.VolleyShare = { open: open, openClub: openClub, buildLink: buildLink };
})();
