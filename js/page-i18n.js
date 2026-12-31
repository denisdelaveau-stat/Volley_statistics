/* The public pages (connexion.html, rejoindre.html, club-request.html, aide.html, privacy.html) in the 9 languages
   of the app (SYS-I18N-17). The pages hold their French and English texts (`lang="fr"` / `lang="en"` elements, shown
   by the class `en` of the body); for another language this module loads js/i18n/pages/<code>.js while the page is
   parsed (same origin: allowed by the CSP) and replaces the inner HTML of each outermost `lang="en"` element with
   its translation, found by its English text (spaces collapsed); a text without translation stays in English.
   - lang: ?lang=<code>, else the language chosen in the app (volleyLive.language.v1), else the language of the
     device, else English (as the app, SYS-I18N-12).
   - apply(code): shows the page in that language (the page script calls it from its own set()).
   - t(english): the translation of an English text of a page script, or the text itself.
   - mount(el): draws the language picker in `el` (the console draws its top bar again with each page).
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
  // ------------------------------------------------------------------ the picker (variant A, 2026-12-31)
  // In place of the FR / EN buttons of `.langs`: one pill « flag + code ▾ » that opens a menu of the 9 languages, each
  // named in its own language with its flag (no `lang` attribute on them: the pages hide the
  // `lang` blocks of the other language) (drawn as in js/shared-i18n.js, which these pages do not load). A choice is
  // stored for the app too and the page opens again in that language (its scripts read the language once).
  var NAMES = {
    fr: 'Français',
    en: 'English',
    de: 'Deutsch',
    it: 'Italiano',
    es: 'Español',
    pl: 'Polski',
    el: 'Ελληνικά',
    tr: 'Türkçe',
    nl: 'Nederlands',
  };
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
  function flag(code) {
    return (
      '<svg class="lang-flag" viewBox="' +
      FLAG[code][0] +
      '" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
      FLAG[code][1] +
      '</svg>'
    );
  }
  // The address of this page in another language: ?lang= replaced, the rest of the query and the hash kept.
  function addressIn(code) {
    var q = location.search
      .replace(/^\?/, '')
      .split('&')
      .filter(function (x) {
        return x && !/^lang=/.test(x);
      });
    q.push('lang=' + code);
    return location.pathname + '?' + q.join('&') + location.hash;
  }
  // `i` is the place of the language in CODES (read from the menu as a number): only a constant code builds the address.
  function choose(i) {
    var code = CODES[i];
    if (!code) return;
    try {
      localStorage.setItem('volleyLive.language.v1', JSON.stringify(code));
    } catch (e) {
      /* the address keeps the choice for this page */
    }
    if (code === lang) return close();
    location.assign(addressIn(code));
  }
  var box = null;
  function close() {
    if (!box) return;
    var pill = box.querySelector('.lang-pill'),
      menu = box.querySelector('.lang-menu');
    menu.hidden = true;
    pill.setAttribute('aria-expanded', 'false');
  }
  function open() {
    var pill = box.querySelector('.lang-pill'),
      menu = box.querySelector('.lang-menu'),
      sel = menu.querySelector('[aria-current="true"]');
    menu.hidden = false;
    pill.setAttribute('aria-expanded', 'true');
    if (sel) sel.focus();
  }
  // el: the `.langs` box of the page, or one the console draws again with each page (mount(el)).
  var listening = false;
  function picker(el) {
    box = el && el.nodeType === 1 ? el : document.querySelector('.langs');
    if (!box) return;
    box.classList.add('lang-picker');
    box.innerHTML =
      '<button type="button" class="lang-pill" aria-haspopup="true" aria-expanded="false" aria-label="' +
      NAMES[lang] +
      '">' +
      flag(lang) +
      '<span>' +
      lang.toUpperCase() +
      '</span><span class="lang-caret" aria-hidden="true">▾</span></button><div class="lang-menu" hidden>' +
      CODES.map(function (c) {
        return (
          '<button type="button" class="lang-item" data-page-lang="' +
          c +
          '"' +
          (c === lang ? ' aria-current="true"' : '') +
          '>' +
          flag(c) +
          '<span>' +
          NAMES[c] +
          '</span></button>'
        );
      }).join('') +
      '</div>';
    box.addEventListener('click', function (e) {
      var item = e.target.closest('[data-page-lang]');
      if (item) return choose(CODES.indexOf(item.getAttribute('data-page-lang')));
      if (e.target.closest('.lang-pill')) {
        if (box.querySelector('.lang-menu').hidden) open();
        else close();
      }
    });
    if (listening) return;
    listening = true;
    document.addEventListener('click', function (e) {
      if (box && !box.contains(e.target)) close();
    });
    document.addEventListener('keydown', function (e) {
      if (!box || e.key !== 'Escape' || box.querySelector('.lang-menu').hidden) return;
      close();
      box.querySelector('.lang-pill').focus();
    });
  }
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', function () {
      picker();
    });
  else picker();

  window.VolleyPageI18n = {
    CODES: CODES,
    lang: function () {
      return lang;
    },
    apply: apply,
    t: t,
    fill: fill,
    mount: picker,
  };
})();
