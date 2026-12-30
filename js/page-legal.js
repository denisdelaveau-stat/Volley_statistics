// The help and privacy pages: language switch (moved out of the pages for the Content-Security-Policy, SYS-SEC-14).
// Spec: docs/specs/SYS-PWA.md, SYS-SEC.
(function () {
  var me = document.currentScript;
  var TITLE = { en: me.getAttribute('data-title-en'), fr: me.getAttribute('data-title-fr') };
  function set(lang) {
    document.body.classList.toggle('en', lang === 'en');
    document.documentElement.lang = lang;
    document
      .querySelector('a.back')
      .setAttribute('aria-label', lang === 'en' ? 'Back to the app' : 'Retour à l’application');
    document.title = 'VollEYes · ' + (lang === 'en' ? TITLE.en : TITLE.fr);
    document.querySelectorAll('[data-lang]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === lang));
    });
  }
  var lang = 'fr';
  try {
    lang = JSON.parse(localStorage.getItem('volleyLive.language.v1') || '"fr"') === 'en' ? 'en' : 'fr';
  } catch (e) {}
  if (/[?&]lang=en\b/.test(location.search)) lang = 'en';
  set(lang);
  document.querySelector('.langs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-lang]');
    if (b) set(b.getAttribute('data-lang'));
  });
})();
