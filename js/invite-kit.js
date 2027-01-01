/* Invitation kit (onboarding slice S3, SYS-SHARE-45, UI-LIBRARY-28). Made from a subscription link while it is still on the
 * screen (the server keeps only its hash): tabs LIEN, QR, AFFICHE (A4 / A3, printed by the browser, PDF possible) and
 * INSTAGRAM (a square picture drawn on a canvas, saved or shared, and its caption).
 * Each support adds its channel to the link (« &src=qr », « poster », « insta »): the club counts its subscribers per
 * channel (subscription_sources, migration 012). The LIEN tab keeps the plain link (« link »).
 * The invitation of a supporter (scope CLUB_INVITE) opens the same sheet with LIEN and QR only and no channel: the server
 * records « invite » for it.
 *   VolleyInviteKit.open({ url, club, tabs, channels, title, intro })
 * Needs vendor/qrcode/qrcode.js (window.qrcode).
 * Spec: docs/specs/UI-LIBRARY.md (UI-LIBRARY-28), SYS-SHARE (SYS-SHARE-45). */
(function () {
  'use strict';
  var t = window.VolleyI18n.t,
    esc = window.VolleyDom.esc;
  var ALL = ['link', 'qr', 'poster', 'insta'],
    SRC = { qr: 'qr', poster: 'poster', insta: 'insta' };
  var kit = null; // { url, club, tabs, channels, title, intro, tab, size, message }

  // The link of one support: the channel follows the token, after the « # ».
  function urlFor(tab) {
    return kit.channels && SRC[tab] ? kit.url + '&src=' + SRC[tab] : kit.url;
  }
  function matrix(text) {
    var q = window.qrcode(0, 'M');
    q.addData(text);
    q.make();
    return q;
  }
  // A crisp SVG: one path of dark modules, a quiet zone of 4 modules.
  function qrSvg(text, px) {
    var q = matrix(text),
      n = q.getModuleCount(),
      d = '';
    for (var r = 0; r < n; r++)
      for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + 4) + ' ' + (r + 4) + 'h1v1h-1z';
    return (
      '<svg class="kit-qr" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
      (n + 8) +
      ' ' +
      (n + 8) +
      '" width="' +
      px +
      '" height="' +
      px +
      '" shape-rendering="crispEdges" role="img" aria-label="' +
      esc(t('kit.qrLabel')) +
      '" data-kit-url="' +
      esc(text) +
      '"><rect width="100%" height="100%" fill="#fff"/><path fill="#000" d="' +
      d +
      '"/></svg>'
    );
  }
  function drawQr(ctx, text, x, y, size) {
    var q = matrix(text),
      n = q.getModuleCount(),
      cell = size / (n + 8);
    ctx.fillStyle = '#fff';
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = '#000';
    for (var r = 0; r < n; r++)
      for (var c = 0; c < n; c++)
        if (q.isDark(r, c))
          ctx.fillRect(
            Math.floor(x + (c + 4) * cell),
            Math.floor(y + (r + 4) * cell),
            Math.ceil(cell),
            Math.ceil(cell)
          );
  }
  function fitText(ctx, text, max, size, weight) {
    var s = size;
    do {
      ctx.font = weight + ' ' + s + 'px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
      s -= 2;
    } while (ctx.measureText(text).width > max && s > 20);
  }
  // The square picture for Instagram, 1080 × 1080.
  function instaCanvas() {
    var cv = document.createElement('canvas'),
      ctx = cv.getContext('2d'),
      W = 1080;
    cv.width = W;
    cv.height = W;
    var g = ctx.createLinearGradient(0, 0, W, W);
    g.addColorStop(0, '#0d1117');
    g.addColorStop(1, '#1f2a44');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, W);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    if (kit.club) {
      ctx.fillStyle = '#9aabbb';
      fitText(ctx, kit.club.toUpperCase(), W - 160, 40, '700');
      ctx.fillText(kit.club.toUpperCase(), W / 2, 130);
    }
    ctx.fillStyle = '#ffffff';
    fitText(ctx, t('kit.instaLine1'), W - 160, 96, '900');
    ctx.fillText(t('kit.instaLine1'), W / 2, 240);
    ctx.fillStyle = '#f5c518';
    fitText(ctx, t('kit.instaLine2'), W - 160, 96, '900');
    ctx.fillText(t('kit.instaLine2'), W / 2, 340);
    ctx.fillStyle = '#ffffff';
    if (ctx.roundRect) {
      ctx.beginPath();
      ctx.roundRect(W / 2 - 230, 390, 460, 460, 36);
      ctx.fill();
    } else ctx.fillRect(W / 2 - 230, 390, 460, 460);
    drawQr(ctx, urlFor('insta'), W / 2 - 210, 410, 420);
    var pill = t('kit.instaPill');
    fitText(ctx, pill, W - 240, 44, '800');
    var pw = ctx.measureText(pill).width + 80;
    ctx.fillStyle = '#f5c518';
    if (ctx.roundRect) {
      ctx.beginPath();
      ctx.roundRect(W / 2 - pw / 2, 900, pw, 90, 45);
      ctx.fill();
    } else ctx.fillRect(W / 2 - pw / 2, 900, pw, 90);
    ctx.fillStyle = '#111111';
    ctx.fillText(pill, W / 2, 960);
    return cv;
  }
  // The QR code alone, 1024 × 1024, for a flyer or a slide.
  function qrCanvas() {
    var cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 1024;
    drawQr(cv.getContext('2d'), urlFor('qr'), 0, 0, 1024);
    return cv;
  }
  function fileName(kind) {
    var base = String(kit.club || 'club')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase();
    return (base || 'club') + '-' + kind + '.png';
  }
  // Shared with the sheet of the device when it takes files (iPhone, iPad), downloaded otherwise.
  function savePicture(cv, kind) {
    cv.toBlob(function (blob) {
      if (!blob || !kit) return;
      var name = fileName(kind),
        file = typeof File === 'function' ? new File([blob], name, { type: 'image/png' }) : null;
      if (file && navigator.canShare && navigator.share && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file], title: kit.club }).then(
          function () {
            say(t('kit.saved'));
          },
          function () {
            /* cancelled by the user */
          }
        );
        return;
      }
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () {
        URL.revokeObjectURL(a.href);
      }, 10000);
      say(t('kit.saved'));
    }, 'image/png');
  }
  function caption() {
    return kit.club
      ? t('kit.caption', { club: kit.club, url: urlFor('insta') })
      : t('kit.captionNoClub', { url: urlFor('insta') });
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText)
      navigator.clipboard.writeText(text).then(
        function () {
          say(t('kit.copied'));
        },
        function () {
          say(t('share.copyByHand'));
        }
      );
    else say(t('share.copyByHand'));
  }
  function say(text) {
    if (!kit) return;
    kit.message = text;
    var el = document.querySelector('#inviteKitDialog .share-msg');
    if (el) el.textContent = text;
  }

  // ------------------------------------------------------------------------------------------------ the poster
  var SIZES = ['A4', 'A3'];
  function posterHtml() {
    return (
      '<div class="kit-poster kit-' +
      kit.size.toLowerCase() +
      '" data-kit-poster><div class="kit-poster-club">' +
      esc(kit.club.toUpperCase()) +
      '</div><div class="kit-poster-title">' +
      esc(t('kit.posterTitle')) +
      '</div>' +
      qrSvg(urlFor('poster'), 220) +
      '<div class="kit-poster-scan">' +
      esc(t('kit.posterScan')) +
      '</div><ol class="kit-poster-steps"><li>' +
      esc(t('kit.step1')) +
      '</li><li>' +
      esc(t('kit.step2')) +
      '</li><li>' +
      esc(t('kit.step3')) +
      '</li></ol></div>'
    );
  }
  // The poster alone on the page, at the paper size chosen; the browser prints it or saves it as a PDF.
  function printPoster() {
    var holder = document.getElementById('kitPrint') || document.createElement('div'),
      page = document.getElementById('kitPage') || document.createElement('style');
    holder.id = 'kitPrint';
    holder.innerHTML = posterHtml();
    page.id = 'kitPage';
    page.textContent = '@page { size: ' + kit.size + ' portrait; margin: 0; }';
    document.body.appendChild(holder);
    document.head.appendChild(page);
    document.documentElement.classList.add('kit-printing');
    var done = function () {
      document.documentElement.classList.remove('kit-printing');
      window.removeEventListener('afterprint', done);
    };
    window.addEventListener('afterprint', done);
    try {
      window.print();
    } finally {
      // Some browsers print synchronously and never send « afterprint ».
      setTimeout(done, 1000);
    }
  }

  // ------------------------------------------------------------------------------------------------ the sheet
  function tabHtml() {
    var tab = kit.tab;
    if (tab === 'link')
      return (
        '<div class="share-link" data-kit-link>' +
        esc(urlFor('link')) +
        '</div><div class="share-actions"><button type="button" class="mh-primary" data-kit-copy>' +
        esc(t('share.copy')) +
        '</button>' +
        (navigator.share ? '<button type="button" data-kit-send>' + esc(t('share.send')) + '</button>' : '') +
        '</div>'
      );
    if (tab === 'qr')
      return (
        '<div class="kit-qr-box">' +
        qrSvg(urlFor('qr'), 200) +
        '</div><p class="kit-hint">' +
        esc(t('kit.qrHint')) +
        '</p><div class="share-actions"><button type="button" class="mh-primary" data-kit-save-qr>' +
        esc(t('kit.saveQr')) +
        '</button></div>'
      );
    if (tab === 'poster')
      return (
        '<div class="kit-preview">' +
        posterHtml() +
        '</div><div class="kit-sizes" role="radiogroup" aria-label="' +
        esc(t('kit.size')) +
        '">' +
        SIZES.map(function (s) {
          return (
            '<button type="button" role="radio" aria-checked="' +
            (kit.size === s) +
            '" class="kit-size' +
            (kit.size === s ? ' on' : '') +
            '" data-kit-size="' +
            s +
            '">' +
            s +
            '</button>'
          );
        }).join('') +
        '</div><div class="share-actions"><button type="button" class="mh-primary" data-kit-print>' +
        esc(t('kit.print')) +
        '</button></div>'
      );
    return (
      '<div class="kit-preview kit-insta" data-kit-insta></div><div class="share-actions"><button type="button" class="mh-primary" data-kit-save-insta>' +
      esc(t('kit.saveImage')) +
      '</button><button type="button" data-kit-caption>' +
      esc(t('kit.copyCaption')) +
      '</button></div><p class="kit-hint">' +
      esc(t('kit.captionHint')) +
      '</p>'
    );
  }
  function html() {
    var h =
      '<div class="mh-dialog-inner"><div class="library-info-handle" aria-hidden="true"></div><h2 id="inviteKitTitle">' +
      esc(kit.title) +
      '</h2><p class="share-match">' +
      esc(kit.intro) +
      '</p>';
    if (kit.tabs.length > 1)
      h +=
        '<div class="kit-tabs" role="tablist">' +
        kit.tabs
          .map(function (x) {
            return (
              '<button type="button" role="tab" class="kit-tab' +
              (x === kit.tab ? ' on' : '') +
              '" aria-selected="' +
              (x === kit.tab) +
              '" data-kit-tab="' +
              x +
              '">' +
              esc(t('kit.tab.' + x)) +
              '</button>'
            );
          })
          .join('') +
        '</div>';
    return (
      h +
      '<div class="kit-body" data-kit-body="' +
      kit.tab +
      '">' +
      tabHtml() +
      '</div><p class="share-msg" role="status" aria-live="polite">' +
      esc(kit.message || '') +
      '</p><div class="mh-dialog-actions"><button type="button" data-kit-close>' +
      esc(t('common.close')) +
      '</button></div></div>'
    );
  }
  function dialog() {
    var d = document.getElementById('inviteKitDialog');
    if (d) return d;
    d = document.createElement('dialog');
    d.id = 'inviteKitDialog';
    d.className = 'match-hub-dialog library-info-sheet';
    d.setAttribute('aria-labelledby', 'inviteKitTitle');
    document.body.appendChild(d);
    d.addEventListener('click', onClick);
    d.addEventListener('close', function () {
      kit = null; // the link shown once is forgotten with the sheet
      d.innerHTML = '';
    });
    return d;
  }
  function draw() {
    if (!kit) return;
    dialog().innerHTML = html();
    var holder = document.querySelector('#inviteKitDialog [data-kit-insta]');
    if (holder) holder.appendChild(instaCanvas());
  }
  function onClick(e) {
    var el = e.target.closest && e.target.closest('button');
    if (!el || !kit) return;
    // The tab and the size read back from the button are kept only when they are one of ours (they go into the HTML).
    if (el.hasAttribute('data-kit-tab')) {
      var tab = el.getAttribute('data-kit-tab');
      if (kit.tabs.indexOf(tab) < 0) return;
      kit.tab = tab;
      kit.message = '';
      draw();
    } else if (el.hasAttribute('data-kit-size')) {
      var size = el.getAttribute('data-kit-size');
      if (SIZES.indexOf(size) < 0) return;
      kit.size = size;
      draw();
    } else if (el.hasAttribute('data-kit-copy')) copyText(urlFor('link'));
    else if (el.hasAttribute('data-kit-send'))
      navigator.share({ title: kit.club, url: urlFor('link') }).catch(function () {
        /* cancelled by the user */
      });
    else if (el.hasAttribute('data-kit-save-qr')) savePicture(qrCanvas(), 'qr');
    else if (el.hasAttribute('data-kit-print')) printPoster();
    else if (el.hasAttribute('data-kit-save-insta')) savePicture(instaCanvas(), 'instagram');
    else if (el.hasAttribute('data-kit-caption')) copyText(caption());
    else if (el.hasAttribute('data-kit-close')) {
      var d = dialog();
      if (d.close) d.close();
      else {
        d.removeAttribute('open');
        kit = null;
        d.innerHTML = '';
      }
    }
  }
  // opts: { url (the link, without channel), club (its name), tabs (default all four), channels (add « &src= »,
  // default true), title, intro, tab (the first one shown) }
  function open(opts) {
    if (!opts || !opts.url || typeof window.qrcode !== 'function') return false;
    var tabs = (opts.tabs || ALL).filter(function (x) {
      return ALL.indexOf(x) >= 0;
    });
    kit = {
      url: opts.url,
      club: opts.club || '',
      tabs: tabs,
      channels: opts.channels !== false,
      title: opts.title || t('kit.title'),
      intro: opts.intro || '',
      tab: opts.tab && tabs.indexOf(opts.tab) >= 0 ? opts.tab : tabs[0],
      size: 'A4',
      message: '',
    };
    var d = dialog();
    draw();
    if (typeof d.showModal === 'function') {
      if (!d.open) d.showModal();
    } else d.setAttribute('open', '');
    return true;
  }
  window.VolleyInviteKit = { open: open, qrSvg: qrSvg };
})();
