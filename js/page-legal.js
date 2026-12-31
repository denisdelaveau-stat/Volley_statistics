// The help and privacy pages: language switch (moved out of the pages for the Content-Security-Policy, SYS-SEC-14).
// Spec: docs/specs/SYS-PWA.md, SYS-SEC.
(function () {
  var I = window.VolleyPageI18n;
  var me = document.currentScript;
  var TITLE = { en: me.getAttribute('data-title-en'), fr: me.getAttribute('data-title-fr') };
  function set(lang) {
    I.apply(lang);
    document
      .querySelector('a.back')
      .setAttribute('aria-label', lang === 'fr' ? 'Retour à l’application' : I.t('Back to the app'));
    document.title = 'VollEYes · ' + (lang === 'fr' ? TITLE.fr : I.t(TITLE.en));
    document.querySelectorAll('[data-lang]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === lang));
    });
  }
  var lang = I.lang();
  set(lang);
  document.querySelector('.langs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-lang]');
    if (b) set(b.getAttribute('data-lang'));
  });
})();
