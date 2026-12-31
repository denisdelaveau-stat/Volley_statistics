/* VollEYes translations: window.VolleyI18n. Loaded after the dictionaries js/i18n/*.js.
   - t(key, params): text of `key` in the current language, `{name}` placeholders replaced by params.name. Falls back
     to English, then to French, then to the key itself (and reports the missing key once in the console). The result
     is plain text: escape it with VolleyDom.esc() before inserting it with innerHTML.
   - static HTML: data-i18n="key" sets textContent; data-i18n-attr="aria-label:key;title:key" sets attributes.
     apply(root) translates them. A page calls VolleyI18n.apply() once its markup is parsed and before its app
     scripts render anything (otherwise the static text would overwrite what they render); when it does not, the
     whole page is translated when the DOM is ready.
   - language: the choice made in Settings (VolleyDomain.STORAGE.language); without one, the language of the device
     when the app has it, else English.
   - LANGUAGES: the 9 languages of the product, in the order of the list, with their own name and flag; SUPPORTED: the
     ones the app has, the only ones offered: fr and en always loaded by the page, the others (ON_DEMAND) loaded on
     demand: while the page is parsed, the dictionary of the current language is written right after this script
     (same origin, so the CSP allows it), and runs before the scripts of the page.
   Spec: docs/specs/SYS-I18N.md. */
(function () {
  'use strict';
  // Flags drawn inline (no image file, no id), 3:2 frame; `en` is the flag of the United Kingdom.
  function bands(colours, vertical) {
    var n = colours.length;
    return colours
      .map(function (c, i) {
        return vertical
          ? '<rect x="' + i + '" width="1" height="' + (n * 2) / 3 + '" fill="' + c + '"/>'
          : '<rect y="' + i + '" width="' + (n * 3) / 2 + '" height="1" fill="' + c + '"/>';
      })
      .join('');
  }
  var FLAG = {
    fr: ['0 0 3 2', bands(['#0055a4', '#fff', '#ef4135'], true)],
    en: [
      '0 0 60 30',
      '<rect width="60" height="30" fill="#012169"/><path d="M0 0l60 30M60 0L0 30" stroke="#fff" stroke-width="6"/>' +
        '<path d="M0 0l60 30M60 0L0 30" stroke="#c8102e" stroke-width="2.4"/>' +
        '<path d="M30 0v30M0 15h60" stroke="#fff" stroke-width="10"/>' +
        '<path d="M30 0v30M0 15h60" stroke="#c8102e" stroke-width="6"/>',
    ],
    de: ['0 0 4.5 3', bands(['#000', '#dd0000', '#ffce00'])],
    it: ['0 0 3 2', bands(['#009246', '#fff', '#ce2b37'], true)],
    es: ['0 0 3 2', '<rect width="3" height="2" fill="#aa151b"/><rect y=".5" width="3" height="1" fill="#f1bf00"/>'],
    pl: ['0 0 3 2', '<rect width="3" height="2" fill="#dc143c"/><rect width="3" height="1" fill="#fff"/>'],
    el: [
      '0 0 27 18',
      '<rect width="27" height="18" fill="#0d5eaf"/><path d="M0 3h27M0 9h27M0 15h27" stroke="#fff" stroke-width="2"/>' +
        '<rect width="10" height="10" fill="#0d5eaf"/><path d="M5 0v10M0 5h10" stroke="#fff" stroke-width="2"/>',
    ],
    tr: [
      '0 0 30 20',
      '<rect width="30" height="20" fill="#e30a17"/><circle cx="11" cy="10" r="5" fill="#fff"/>' +
        '<circle cx="12.25" cy="10" r="4" fill="#e30a17"/><path fill="#fff" d="M15.6 10l3.9-1.3-2.4 3.3V8l2.4 3.3z"/>',
    ],
    nl: ['0 0 4.5 3', bands(['#ae1c28', '#fff', '#21468b'])],
  };
  // Each language is named in its own language, whatever the language of the interface.
  var LANGUAGES = [
    { code: 'fr', name: 'Français' },
    { code: 'en', name: 'English' },
    { code: 'de', name: 'Deutsch' },
    { code: 'it', name: 'Italiano' },
    { code: 'es', name: 'Español' },
    { code: 'pl', name: 'Polski' },
    { code: 'el', name: 'Ελληνικά' },
    { code: 'tr', name: 'Türkçe' },
    { code: 'nl', name: 'Nederlands' },
  ];
  // Dictionaries js/i18n/<code>.js that the page does not load itself: only the one of the current language is loaded.
  var ON_DEMAND = ['de', 'it', 'es', 'pl', 'el', 'tr', 'nl'];
  var messages = (window.VolleyI18nMessages = window.VolleyI18nMessages || {}),
    SUPPORTED = LANGUAGES.map(function (l) {
      return l.code;
    }).filter(function (code) {
      return !!messages[code] || ON_DEMAND.indexOf(code) > -1;
    }),
    DEFAULT = 'fr', // the language of the texts written in the HTML, and the last fallback
    FALLBACK = 'en', // the language of a device the app does not speak
    KEY = window.VolleyDomain.STORAGE.language,
    reported = {};

  function supported(code) {
    return SUPPORTED.indexOf(code) > -1;
  }
  // First language of the device the app has (navigator.languages, « de-AT » counts as « de »), else English.
  function deviceLanguage() {
    var nav = window.navigator || {},
      list = nav.languages && nav.languages.length ? nav.languages : [nav.language];
    for (var i = 0; i < list.length; i++) {
      var code = String(list[i] || '')
        .toLowerCase()
        .split('-')[0];
      if (supported(code)) return code;
    }
    return supported(FALLBACK) ? FALLBACK : DEFAULT;
  }
  function lang() {
    var stored = window.VolleyDomain.readStored(KEY, null);
    return supported(stored) ? stored : deviceLanguage();
  }
  var current = lang();
  // The dictionary of a language loaded on demand; when it cannot load (offline, never cached), t() falls back to
  // English, then French.
  if (!messages[current] && ON_DEMAND.indexOf(current) > -1 && document.readyState === 'loading' && document.write)
    document.write('<script src="js/i18n/' + current + '.js"></script>');

  function flag(code) {
    var f = FLAG[code];
    return f
      ? '<svg class="lang-flag" viewBox="' +
          f[0] +
          '" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
          f[1] +
          '</svg>'
      : '';
  }

  function t(key, params) {
    var text = (messages[current] || {})[key];
    if (text == null && current !== DEFAULT) text = (messages[FALLBACK] || {})[key];
    if (text == null) text = (messages[DEFAULT] || {})[key];
    if (text == null) {
      if (!reported[key]) console.warn('VolleyLive: missing translation for ' + key);
      reported[key] = true;
      return key;
    }
    return !params
      ? text
      : text.replace(/\{(\w+)\}/g, function (match, name) {
          return params[name] == null ? match : String(params[name]);
        });
  }

  // Stores the language; the caller reloads the page so that every screen is rendered again.
  function setLanguage(next) {
    if (!supported(next)) return false;
    localStorage.setItem(KEY, JSON.stringify(next));
    return true;
  }

  var applied = false;
  function apply(root) {
    var scope = root || document;
    if (scope === document) applied = true;
    scope.querySelectorAll('[data-i18n]').forEach(function (el) {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    scope.querySelectorAll('[data-i18n-attr]').forEach(function (el) {
      el.getAttribute('data-i18n-attr')
        .split(';')
        .forEach(function (pair) {
          var parts = pair.split(':');
          if (parts.length === 2) el.setAttribute(parts[0].trim(), t(parts[1].trim()));
        });
    });
  }

  document.documentElement.lang = current;
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', function () {
      if (!applied) apply(document);
    });
  else apply(document);

  window.VolleyI18n = {
    SUPPORTED: SUPPORTED,
    ON_DEMAND: ON_DEMAND,
    LANGUAGES: LANGUAGES,
    DEFAULT: DEFAULT,
    FALLBACK: FALLBACK,
    flag: flag,
    deviceLanguage: deviceLanguage,
    lang: function () {
      return current;
    },
    t: t,
    setLanguage: setLanguage,
    apply: apply,
  };
})();
