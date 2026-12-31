/* The administration console (admin.html) in the 9 languages of the app (SYS-I18N-19). The texts of the console are
   written in French in its scripts and go through tx(french, params): this module returns their translation, found
   by the French text itself in js/i18n/admin/<code>.js (window.VolleyAdminMessages.<code>, loaded while the page is
   parsed, same origin: allowed by the CSP), else the English one, else the French text. `{name}` placeholders are
   replaced by params.name (a value the caller has escaped when it goes into HTML).
   - lang: the language of js/page-i18n.js (?lang=, the language chosen in the app, the device, else English), French
     in Node (the unit tests).
   - locale(): the locale of the dates and the sorts (fr-FR, en-GB, de-DE …).
   Loaded after js/page-i18n.js and before the scripts of the console. Spec: docs/specs/SYS-I18N.md. */
(function (root) {
  'use strict';
  var LOCALES = {
    fr: 'fr-FR',
    en: 'en-GB',
    de: 'de-DE',
    it: 'it-IT',
    es: 'es-ES',
    pl: 'pl-PL',
    el: 'el-GR',
    tr: 'tr-TR',
    nl: 'nl-NL',
  };
  var page = root.VolleyPageI18n,
    lang = page ? page.lang() : 'fr',
    messages = (root.VolleyAdminMessages = root.VolleyAdminMessages || {});
  if (lang !== 'fr' && typeof document !== 'undefined' && document.readyState === 'loading' && document.write) {
    if (lang !== 'en') document.write('<script src="js/i18n/admin/en.js"></script>');
    document.write('<script src="js/i18n/admin/' + lang + '.js"></script>');
  }
  if (typeof document !== 'undefined') document.documentElement.lang = lang;

  function t(french, params) {
    var text = lang === 'fr' ? null : (messages[lang] || {})[french];
    if (text == null && lang !== 'fr') text = (messages.en || {})[french];
    if (text == null) text = french;
    return !params
      ? text
      : text.replace(/\{(\w+)\}/g, function (match, name) {
          return params[name] == null ? match : String(params[name]);
        });
  }
  var api = {
    t: t,
    lang: function () {
      return lang;
    },
    locale: function () {
      return LOCALES[lang] || 'fr-FR';
    },
  };
  root.VolleyAdminI18n = api;
  if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
