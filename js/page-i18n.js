/* The public pages (connexion.html, rejoindre.html, club-request.html, aide.html, privacy.html) in the 9 languages
   of the app (SYS-I18N-17). The pages hold their French and English texts (`lang="fr"` / `lang="en"` elements, shown
   by the class `en` of the body); for another language this module loads js/i18n/pages/<code>.js while the page is
   parsed (same origin: allowed by the CSP) and replaces the inner HTML of each outermost `lang="en"` element with
   its translation, found by its English text (spaces collapsed); a text without translation stays in English.
   - lang: ?lang=<code>, else the language chosen in the app (volleyLive.language.v1), else the language of the
     device, else English (as the app, SYS-I18N-12).
   - apply(code): shows the page in that language (the page script calls it from its own set()).
   - t(english): the translation of an English text of a page script, or the text itself.
   - fill(messages): adds messages[lang] (translated from messages.en, nested objects and lists included) to an
     object { fr: {…}, en: {…} }.
   Loaded before the script of the page. Spec: docs/specs/SYS-I18N.md. */
(function () {
  'use strict';
  var CODES = ['fr', 'en', 'de', 'it', 'es', 'pl', 'el', 'tr', 'nl'];
  function known(code) {
    return CODES.indexOf(code) > -1;
  }
  function pick() {
    var m = /[?&]lang=([a-z]{2})\b/.exec(location.search);
    if (m && known(m[1])) return m[1];
    try {
      var stored = JSON.parse(localStorage.getItem('volleyLive.language.v1') || 'null');
      if (known(stored)) return stored;
    } catch (e) {}
    var nav = window.navigator || {},
      list = nav.languages && nav.languages.length ? nav.languages : [nav.language];
    for (var i = 0; i < list.length; i++) {
      var code = String(list[i] || '')
        .toLowerCase()
        .split('-')[0];
      if (known(code)) return code;
    }
    return 'en';
  }
  var lang = pick();
  window.VolleyPageMessages = window.VolleyPageMessages || {};
  if (lang !== 'fr' && lang !== 'en' && document.readyState === 'loading')
    document.write('<script src="js/i18n/pages/' + lang + '.js"></script>');

  function norm(s) {
    return String(s).replace(/\s+/g, ' ').trim();
  }
  function dict(code) {
    return window.VolleyPageMessages[code] || null;
  }
  // The spaces around the text are kept (« Hello » + name).
  function t(english) {
    var d = dict(lang),
      m = /^(\s*)([\s\S]*?)(\s*)$/.exec(String(english)),
      text = d && d[norm(m[2])];
    return text == null ? english : m[1] + text + m[3];
  }
  var originals = [];
  function apply(code) {
    lang = code;
    originals.forEach(function (o) {
      o.el.innerHTML = o.html;
      o.el.setAttribute('lang', 'en');
    });
    originals = [];
    document.body.classList.toggle('en', code !== 'fr');
    document.documentElement.lang = code;
    var d = dict(code);
    if (!d) return;
    document.querySelectorAll('[lang="en"]').forEach(function (el) {
      if (!document.body.contains(el)) return; // inside a block already translated
      var text = d[norm(el.innerHTML)];
      if (text == null) return;
      originals.push({ el: el, html: el.innerHTML });
      el.innerHTML = text; // a constant of js/i18n/pages/<code>.js, never user data
      el.setAttribute('lang', code);
    });
  }
  function deep(value) {
    if (typeof value === 'string') return t(value);
    if (Array.isArray(value)) return value.map(deep);
    var out = {};
    Object.keys(value).forEach(function (k) {
      out[k] = deep(value[k]);
    });
    return out;
  }
  function fill(messages) {
    if (lang !== 'fr' && lang !== 'en' && messages.en && !messages[lang]) messages[lang] = deep(messages.en);
    return messages;
  }
  window.VolleyPageI18n = {
    CODES: CODES,
    lang: function () {
      return lang;
    },
    apply: apply,
    t: t,
    fill: fill,
  };
})();
