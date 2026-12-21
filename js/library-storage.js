/* Room of the device for the Match Library (audit D4, mock-up C): window.VolleyLibraryStorage.
 * The browser gives the application about 5 million characters of localStorage. The library keeps at most BUDGET of
 * them: beyond it, the oldest matches already kept on the server leave the device (they can be downloaded again).
 * From WARN of the room, a banner in the library says so; when a save still fails, a sheet lets the user export then
 * delete old matches, or choose the matches to delete. The current match is never deleted.
 *   VolleyLibraryStorage.usage(storage)            -> characters used by every key and value
 *   VolleyLibraryStorage.trim(rows, budget)        -> rows without the oldest server rows, under the budget
 *   VolleyLibraryStorage.oldest(rows, free, skip)  -> ids of the oldest rows to delete to free that many characters
 *   VolleyLibraryStorage.connect(hooks)            -> the Match Library gives read, write, render, describe, current
 *   VolleyLibraryStorage.renderBanner()            -> shows or hides the banner of the library
 *   VolleyLibraryStorage.open(reason)              -> opens the sheet ('full' after a failed save, 'near' otherwise)
 *   VolleyLibraryStorage.isQuota(error)            -> true for a full storage error
 * Spec: docs/specs/UI-LIBRARY.md. */
(function () {
  'use strict';
  var LIMIT = 5000000,
    BUDGET = 3500000,
    WARN = 0.8,
    TARGET = 0.6,
    DEMO = 'match_demo_v4.json';
  var hooks = null,
    view = { reason: 'near', step: 'menu', picked: {} };

  function t(key, values) {
    return window.VolleyI18n ? window.VolleyI18n.t(key, values) : key;
  }
  function esc(value) {
    return window.VolleyDom ? window.VolleyDom.esc(value) : String(value);
  }
  function usage(storage) {
    var n = 0;
    try {
      for (var i = 0; i < storage.length; i++) {
        var k = storage.key(i);
        n += k.length + (storage.getItem(k) || '').length;
      }
    } catch (e) {
      /* storage unreadable: counted as empty */
    }
    return n;
  }
  function size(row) {
    return JSON.stringify(row).length + 1;
  }
  function onServer(row) {
    var m = row && row.raw && (row.raw.match || row.raw),
      c = m && m.capture;
    return row.sourceType === 'server' || !!(c && c.mode === 'synchronized' && c.serverMatchId);
  }
  // Rows are newest first: the oldest server rows go first, until the list fits the budget.
  function trim(rows, budget) {
    var out = (rows || []).slice(),
      total = JSON.stringify(out).length,
      limit = budget || BUDGET;
    for (var i = out.length - 1; i >= 0 && total > limit; i--) {
      if (!onServer(out[i])) continue;
      total -= size(out[i]);
      out.splice(i, 1);
    }
    return out;
  }
  function deletable(row, current) {
    return row && row.id !== current && row.sourceName !== DEMO;
  }
  function oldest(rows, free, current) {
    var ids = [],
      freed = 0;
    for (var i = (rows || []).length - 1; i >= 0 && freed < free; i--) {
      if (!deletable(rows[i], current)) continue;
      ids.push(rows[i].id);
      freed += size(rows[i]);
    }
    return ids;
  }
  function isQuota(error) {
    return !!error && (error.name === 'QuotaExceededError' || /quota/i.test(String(error.message || error)));
  }
  // Sizes in MB with one decimal; a small match in KB, never « 0,0 Mo ».
  function mb(chars) {
    var lang = (document.documentElement && document.documentElement.lang) || 'fr';
    if (chars < 100000)
      return t('library.storage.kb', { n: Math.max(1, Math.round(chars / 1000)).toLocaleString(lang) });
    return t('library.storage.mb', {
      n: (chars / 1000000).toLocaleString(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    });
  }

  function $(id) {
    return document.getElementById(id);
  }
  function renderBanner() {
    var box = $('libraryStorageBanner');
    if (!box) return;
    var used = usage(window.localStorage);
    box.hidden = used < WARN * LIMIT;
    if (box.hidden) return;
    box.innerHTML =
      '<strong>' +
      esc(t('library.storage.nearTitle')) +
      '</strong><span>' +
      esc(t('library.storage.nearText', { used: mb(used), limit: mb(LIMIT) })) +
      '</span><button type="button" data-storage-open>' +
      esc(t('library.storage.free')) +
      '</button>';
  }
  function rows() {
    return hooks ? hooks.read() : [];
  }
  function current() {
    return hooks && hooks.current ? hooks.current() : null;
  }
  function menuHtml() {
    var used = usage(window.localStorage),
      list = rows();
    return (
      '<h2 id="libraryStorageTitle">' +
      esc(t(view.reason === 'full' ? 'library.storage.fullTitle' : 'library.storage.nearTitle')) +
      '</h2><p>' +
      esc(t(view.reason === 'full' ? 'library.storage.fullText' : 'library.storage.nearDialogText')) +
      '</p><div class="library-storage-bar" aria-hidden="true"><i style="width:' +
      Math.min(100, Math.round((used / LIMIT) * 100)) +
      '%"></i></div><p class="library-storage-summary">' +
      esc(t('library.storage.summary', { n: list.length, used: mb(used) })) +
      '</p><button type="button" class="library-storage-primary" data-storage-step="export">' +
      esc(t('library.storage.exportOld')) +
      '</button><button type="button" data-storage-step="choose">' +
      esc(t('library.storage.choose')) +
      '</button><button type="button" class="library-storage-later" data-storage-close>' +
      esc(t('library.storage.later')) +
      '</button>'
    );
  }
  function pickHtml() {
    var list = rows(),
      cur = current(),
      n = Object.keys(view.picked).length;
    var items = list
      .filter(function (row) {
        return deletable(row, cur);
      })
      .map(function (row) {
        var d = hooks.describe(row) || {};
        return (
          '<li><label><input type="checkbox" data-storage-pick="' +
          esc(row.id) +
          '"' +
          (view.picked[row.id] ? ' checked' : '') +
          '><span class="library-storage-match"><strong>' +
          esc(d.title || row.id) +
          '</strong><small>' +
          esc([d.date, mb(size(row)), onServer(row) ? t('library.storage.onServer') : ''].filter(Boolean).join(' · ')) +
          '</small></span></label></li>'
        );
      })
      .join('');
    return (
      '<h2 id="libraryStorageTitle">' +
      esc(t('library.storage.pickTitle')) +
      '</h2><ul class="library-storage-list">' +
      (items || '<li class="library-storage-empty">' + esc(t('library.storage.none')) + '</li>') +
      '</ul><button type="button" class="library-storage-primary" data-storage-go' +
      (n ? '' : ' disabled') +
      '>' +
      esc(t(view.step === 'export' ? 'library.storage.exportDelete' : 'library.storage.delete', { n: n })) +
      '</button><button type="button" data-storage-step="menu">' +
      esc(t('library.storage.back')) +
      '</button>'
    );
  }
  function render() {
    var body = $('libraryStorageBody');
    if (!body) return;
    body.innerHTML = view.step === 'menu' ? menuHtml() : pickHtml();
  }
  function open(reason) {
    var dialog = $('libraryStorageDialog');
    if (!dialog) return;
    view = { reason: reason === 'full' ? 'full' : 'near', step: 'menu', picked: {} };
    render();
    if (!dialog.open) {
      if (dialog.showModal) dialog.showModal();
      else dialog.setAttribute('open', '');
    }
  }
  function close() {
    var dialog = $('libraryStorageDialog');
    if (dialog && dialog.open) {
      if (dialog.close) dialog.close();
      else dialog.removeAttribute('open');
    }
  }
  function step(name) {
    view.step = name;
    view.picked = {};
    if (name === 'export') {
      var list = rows(),
        free = usage(window.localStorage) - TARGET * LIMIT;
      oldest(list, Math.max(free, 1), current()).forEach(function (id) {
        view.picked[id] = true;
      });
    }
    render();
  }
  function fileOf(row) {
    var d = hooks.describe(row) || {},
      name =
        String(d.title || row.id)
          .replace(/[^a-z0-9_-]+/gi, '_')
          .replace(/^_+|_+$/g, '')
          .slice(0, 80) || 'match';
    return { name: name + '.json', text: JSON.stringify(row.raw, null, 2) };
  }
  // Each match is exported as its own file, which the library can import again. iPhone and iPad share them in one go;
  // elsewhere they are downloaded one by one. The matches are deleted only once the export went through.
  function exportRows(list) {
    var files = list.map(fileOf);
    try {
      var shared = files.map(function (f) {
        return new File([f.text], f.name, { type: 'application/json' });
      });
      if (navigator.canShare && navigator.canShare({ files: shared }) && /iPhone|iPad|iPod/.test(navigator.userAgent))
        return navigator.share({ files: shared, title: t('library.storage.exportTitle') });
    } catch (e) {
      /* Web Share unavailable: downloads below */
    }
    files.forEach(function (f) {
      var url = URL.createObjectURL(new Blob([f.text], { type: 'application/json' })),
        a = document.createElement('a');
      a.href = url;
      a.download = f.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1500);
    });
    return Promise.resolve();
  }
  function remove(ids) {
    var keep = rows().filter(function (row) {
      return ids.indexOf(row.id) < 0;
    });
    hooks.write(keep);
    close();
    hooks.render();
  }
  function go() {
    var ids = Object.keys(view.picked);
    if (!ids.length || !hooks) return;
    if (view.step !== 'export') {
      remove(ids);
      return;
    }
    var list = rows().filter(function (row) {
      return view.picked[row.id];
    });
    exportRows(list).then(
      function () {
        remove(ids);
      },
      function () {
        /* sharing cancelled: nothing is deleted */
      }
    );
  }
  function bind() {
    document.addEventListener('click', function (event) {
      var el = event.target.closest('[data-storage-open],[data-storage-step],[data-storage-close],[data-storage-go]');
      if (!el) return;
      if (el.hasAttribute('data-storage-open')) open('near');
      else if (el.hasAttribute('data-storage-step')) step(el.getAttribute('data-storage-step'));
      else if (el.hasAttribute('data-storage-close')) close();
      else go();
    });
    document.addEventListener('change', function (event) {
      var id = event.target.getAttribute && event.target.getAttribute('data-storage-pick');
      if (id == null) return;
      if (event.target.checked) view.picked[id] = true;
      else delete view.picked[id];
      var go = document.querySelector('[data-storage-go]'),
        n = Object.keys(view.picked).length;
      if (!go) return;
      go.disabled = !n;
      go.textContent = t(view.step === 'export' ? 'library.storage.exportDelete' : 'library.storage.delete', { n: n });
    });
  }

  var api = {
    LIMIT: LIMIT,
    BUDGET: BUDGET,
    WARN: WARN,
    usage: usage,
    trim: trim,
    oldest: oldest,
    onServer: onServer,
    isQuota: isQuota,
    connect: function (h) {
      hooks = h;
    },
    renderBanner: renderBanner,
    open: open,
  };
  if (typeof document !== 'undefined' && document.addEventListener) bind();
  window.VolleyLibraryStorage = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
