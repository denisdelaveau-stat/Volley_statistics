/* Share a public page (public pages P3, mock-up C chosen by the product owner on 2026-12-22): the sheet opened by
 * « ↗ PARTAGER » on a club page and by « ↗ » on each of its public teams. It shows the QR code of the stable address
 * (SYS-SERVER-24), the address, « COPIER LE LIEN », « PARTAGER… » (the share sheet of the system, when there is one)
 * and « AFFICHE A4 AVEC QR » (printed by the browser, PDF possible). The QR code comes from the invitation kit
 * (js/invite-kit.js, vendor/qrcode); the printed poster uses its print rules (css/invite-kit.css).
 *   VolleyPageShare.open({ url, title, sub, name }) — url: the full address; name: the club or the team, on the poster
 * Spec: docs/specs/UI-SPECTATOR.md (UI-SPECTATOR-20). */
(function () {
  'use strict';
  var t = window.VolleyI18n.t,
    esc = window.VolleyDom.esc;
  var current = null; // { url, title, sub, name }

  function shown(url) {
    return String(url || '').replace(/^https?:\/\//, '');
  }
  function dialog() {
    var d = document.getElementById('pageShareDialog');
    if (d) return d;
    d = document.createElement('dialog');
    d.id = 'pageShareDialog';
    d.className = 'page-share';
    d.setAttribute('aria-labelledby', 'pageShareTitle');
    document.body.appendChild(d);
    d.addEventListener('click', onClick);
    d.addEventListener('close', function () {
      current = null;
      d.innerHTML = '';
    });
    return d;
  }
  function say(text) {
    var el = document.querySelector('#pageShareDialog .page-share-msg');
    if (el) el.textContent = text;
  }
  function html() {
    var K = window.VolleyInviteKit;
    return (
      '<div class="page-share-top"><h3 id="pageShareTitle">' +
      esc(current.title) +
      '</h3><button type="button" class="page-share-close" data-page-share-close aria-label="' +
      esc(t('pageShare.close')) +
      '">✕</button></div><p class="page-share-sub">' +
      esc(current.sub) +
      '</p><div class="page-share-qr">' +
      K.qrSvg(current.url, 200) +
      '</div><div class="page-share-addr" data-page-share-addr>' +
      esc(shown(current.url)) +
      '</div><div class="page-share-row"><button type="button" class="page-share-main" data-page-share-copy>' +
      esc(t('pageShare.copy')) +
      '</button>' +
      (navigator.share
        ? '<button type="button" class="page-share-alt" data-page-share-system>' +
          esc(t('pageShare.system')) +
          '</button>'
        : '') +
      '</div><button type="button" class="page-share-alt page-share-poster" data-page-share-poster>' +
      esc(t('pageShare.poster')) +
      '</button><p class="page-share-msg" role="status" aria-live="polite"></p>'
    );
  }
  function copy() {
    var url = current.url;
    if (navigator.clipboard && navigator.clipboard.writeText)
      navigator.clipboard.writeText(url).then(
        function () {
          say(t('pageShare.copied'));
        },
        function () {
          say(t('share.copyByHand'));
        }
      );
    else say(t('share.copyByHand'));
  }
  // The poster alone on the page (the print rules of css/invite-kit.css), A4 portrait.
  function poster() {
    var holder = document.getElementById('kitPrint') || document.createElement('div'),
      page = document.getElementById('kitPage') || document.createElement('style');
    holder.id = 'kitPrint';
    holder.innerHTML =
      '<div class="kit-poster kit-a4"><div class="kit-poster-club">' +
      esc(String(current.name || '').toUpperCase()) +
      '</div><div class="kit-poster-title">' +
      esc(t('pageShare.posterTitle')) +
      '</div>' +
      window.VolleyInviteKit.qrSvg(current.url, 220) +
      '<div class="kit-poster-scan">' +
      esc(shown(current.url)) +
      '</div><ol class="kit-poster-steps"><li>' +
      esc(t('pageShare.step1')) +
      '</li><li>' +
      esc(t('pageShare.step2')) +
      '</li><li>' +
      esc(t('pageShare.step3')) +
      '</li></ol></div>';
    page.id = 'kitPage';
    page.textContent = '@page { size: A4 portrait; margin: 0; }';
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
      setTimeout(done, 1000);
    }
  }
  function onClick(e) {
    var d = dialog();
    if (e.target === d) return d.close(); // a tap outside the sheet
    var el = e.target.closest && e.target.closest('button');
    if (!el || !current) return;
    if (el.hasAttribute('data-page-share-close')) d.close();
    else if (el.hasAttribute('data-page-share-copy')) copy();
    else if (el.hasAttribute('data-page-share-system'))
      navigator.share({ title: current.title, text: current.sub, url: current.url }).catch(function () {
        /* closed without sharing */
      });
    else if (el.hasAttribute('data-page-share-poster')) poster();
  }
  function open(opts) {
    if (!opts || !opts.url || !window.VolleyInviteKit || typeof window.qrcode !== 'function') return false;
    current = { url: opts.url, title: opts.title || '', sub: opts.sub || '', name: opts.name || '' };
    var d = dialog();
    d.innerHTML = html();
    if (typeof d.showModal === 'function') {
      if (!d.open) d.showModal();
    } else d.setAttribute('open', '');
    return true;
  }
  window.VolleyPageShare = { open: open };
})();
