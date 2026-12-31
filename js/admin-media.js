/* VollEYes administration: the logo of the club, used by the MVP card (UI-COACH-MVP M4b, variant A of
 * 2026-12-22: in the sheet of the club). No photo of a team or a player since 2026-12-26 (product owner; migration 041).
 * The file goes to the private storage bucket « club-media » under the folder of the club
 * (supabase/migrations/019_club_media.sql); the server function admin_set_media records the path. Pure checks at the
 * top (tested in Node), page helpers below. French only, like the console.
 * Spec: docs/specs/UI-ADMIN.md. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VolleyAdminMedia = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  // The texts in French, translated by tx() (js/admin-i18n.js, SYS-I18N-19).
  var I18N =
    (typeof globalThis !== 'undefined' ? globalThis : {}).VolleyAdminI18n ||
    (typeof require === 'function' ? require('./admin-i18n.js') : null);
  function tx(french, params) {
    return I18N ? I18N.t(french, params) : french;
  }

  var BUCKET = 'club-media';
  var MAX_BYTES = 5 * 1024 * 1024;
  var TYPES = ['image/png', 'image/jpeg', 'image/webp'];
  // What each kind needs: the smallest size, the texts of the block (the logo of the club only).
  var KINDS = {
    CLUB: {
      minW: 200,
      minH: 200,
      prefix: 'logo',
      svg: true,
      hint: tx(
        'PNG ou SVG, fond transparent gardé. Toutes les équipes du club l’utilisent ; il remplace le nom du club sur la carte MVP.'
      ),
      size: tx('200 px au minimum'),
    },
  };
  var ERRORS = {
    TYPE: tx('Format non accepté : PNG, JPEG, WebP ou SVG.'),
    HEAVY: tx('Fichier trop lourd : 5 Mo au maximum.'),
    SMALL: tx('Image trop petite'),
    UPLOAD: tx('L’envoi du fichier a échoué. Réessayez.'),
  };

  // ------------------------------------------------------------------------------------------ model (pure)
  // The file before it is read: its type and its weight.
  function checkFile(kind, file) {
    var k = KINDS[kind];
    var svg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || '');
    if (svg ? !k.svg : TYPES.indexOf(file.type) < 0) return 'TYPE';
    if (file.size > MAX_BYTES) return 'HEAVY';
    return null;
  }
  // The image once read: its size against the minimum of the kind (an SVG logo is drawn at the size needed).
  function checkSize(kind, width, height) {
    var k = KINDS[kind];
    if (width < k.minW || height < k.minH) return 'SMALL';
    return null;
  }
  // The path of a new file, in the folder of the club; a new name each time, so no cache shows the old picture.
  function path(clubId, kind, id, type, now) {
    var ext = type === 'image/jpeg' ? 'jpg' : type === 'image/webp' ? 'webp' : 'png';
    return clubId + '/' + KINDS[kind].prefix + '-' + id + '-' + (now || Date.now()) + '.' + ext;
  }
  function message(code, kind) {
    if (code === 'SMALL') return ERRORS.SMALL + ' : ' + KINDS[kind].size + '.';
    return ERRORS[code] || ERRORS.UPLOAD;
  }

  // ------------------------------------------------------------------------------------------ page
  var urls = {}; // signed URLs already asked, by path (valid one hour)

  // « ? » that shows a text on hover or after a click (the click is handled by admin.js).
  function help(text, esc) {
    return (
      '<span class="ad-help"><button type="button" class="ad-help-btn" aria-expanded="false" aria-label="' +
      tx('Aide') +
      '">?</button>' +
      '<span class="ad-help-tip" role="tooltip">' +
      esc(text) +
      '</span></span>'
    );
  }
  // The block of the logo. o: { kind, id, path, esc, head }.
  function block(o) {
    var k = KINDS[o.kind],
      esc = o.esc,
      has = !!o.path;
    var prev = has ? '<img alt="" data-media-src="' + esc(o.path) + '">' : '<span>' + tx('Aucun logo') + '</span>';
    var status = has ? tx('Logo enregistré') : esc(k.size);
    var accept = TYPES.join(',') + (k.svg ? ',image/svg+xml,.svg' : '');
    return (
      '<div class="ad-media" data-media-kind="' +
      o.kind +
      '" data-media-id="' +
      esc(o.id) +
      '"><div class="ad-media-prev ad-media-' +
      o.kind.toLowerCase() +
      '">' +
      prev +
      '</div><div class="ad-media-side">' +
      (o.head ? '<div class="ad-media-head">' + o.head + '</div>' : '') +
      '<p class="ad-media-status">' +
      status +
      // The advice stays behind « ? »: on hover, or a click (UI-ADMIN-05).
      ' ' +
      help(k.hint, esc) +
      '</p>' +
      '<div class="ad-media-btns">' +
      '<label class="ad-btn ghost sm ad-media-pick">' +
      (has ? tx('Remplacer') : tx('Ajouter le logo')) +
      '<input type="file" hidden accept="' +
      accept +
      '"></label>' +
      (has ? '<button class="ad-btn ghost sm danger" data-media-del>' + tx('Supprimer') + '</button>' : '') +
      '</div></div></div>'
    );
  }

  // Signed URLs for the previews drawn by the page ([data-media-src] on an img).
  function hydrate(scope, client) {
    var c = client();
    if (!c || !c.storage) return;
    var nodes = scope.querySelectorAll('[data-media-src]');
    Array.prototype.forEach.call(nodes, function (el) {
      signed(c, el.getAttribute('data-media-src')).then(function (url) {
        if (url) el.src = url;
      });
    });
  }
  function signed(c, p) {
    if (urls[p]) return Promise.resolve(urls[p]);
    return Promise.resolve(c.storage.from(BUCKET).createSignedUrl(p, 3600)).then(
      function (r) {
        var url = r && r.data && r.data.signedUrl;
        if (url) urls[p] = url;
        return url || null;
      },
      function () {
        return null;
      }
    );
  }

  // Reads the image, checks it; an SVG logo becomes a PNG (at most 1024 px), so the app never draws an SVG.
  function prepare(kind, file) {
    var bad = checkFile(kind, file);
    if (bad) return Promise.reject({ code: bad });
    var svg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name || '');
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new root.Image();
      img.onload = function () {
        var w = img.naturalWidth || 1024,
          h = img.naturalHeight || 1024;
        if (svg) {
          var s = 1024 / Math.max(w, h);
          var cv = root.document.createElement('canvas');
          cv.width = Math.round(w * s);
          cv.height = Math.round(h * s);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          URL.revokeObjectURL(url);
          return cv.toBlob(function (b) {
            if (b) resolve({ blob: b, type: 'image/png' });
            else reject({ code: 'TYPE' });
          }, 'image/png');
        }
        URL.revokeObjectURL(url);
        var small = checkSize(kind, w, h);
        if (small) return reject({ code: small });
        resolve({ blob: file, type: file.type });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject({ code: 'TYPE' });
      };
      img.src = url;
    });
  }

  // Wires every block of a scope. ctx: { client, call, clubId, toast, done(), fail(error) }.
  function wire(scope, ctx) {
    Array.prototype.forEach.call(scope.querySelectorAll('.ad-media'), function (box) {
      var kind = box.getAttribute('data-media-kind'),
        id = box.getAttribute('data-media-id');
      var input = box.querySelector('input[type=file]'),
        del = box.querySelector('[data-media-del]');
      var send = function (file) {
        upload(ctx, kind, id, file).then(
          function () {
            ctx.toast(tx('Enregistré'));
            return ctx.done();
          },
          function (e) {
            if (e && e.code) ctx.toast(message(e.code, kind), true);
            else ctx.fail(e);
          }
        );
      };
      input.onchange = function () {
        if (input.files && input.files[0]) send(input.files[0]);
      };
      box.ondragover = function (e) {
        e.preventDefault();
        box.classList.add('drag');
      };
      box.ondragleave = function () {
        box.classList.remove('drag');
      };
      box.ondrop = function (e) {
        e.preventDefault();
        box.classList.remove('drag');
        var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (f) send(f);
      };
      if (del)
        del.onclick = function () {
          if (!root.confirm(tx('Supprimer le logo du club ? Le fichier est effacé du serveur.'))) return;
          ctx.call('admin_set_media', { p_kind: kind, p_id: id, p_path: null, p_consent: false }).then(function (old) {
            return removeFile(ctx, old).then(function () {
              ctx.toast(tx('Supprimé'));
              return ctx.done();
            });
          }, ctx.fail);
        };
    });
  }
  function upload(ctx, kind, id, file) {
    return prepare(kind, file).then(function (img) {
      var c = ctx.client(),
        p = path(ctx.clubId, kind, id, img.type);
      return Promise.resolve(c.storage.from(BUCKET).upload(p, img.blob, { contentType: img.type, upsert: false }))
        .then(function (r) {
          if (r && r.error) return Promise.reject({ code: 'UPLOAD' });
          return ctx.call('admin_set_media', {
            p_kind: kind,
            p_id: id,
            p_path: p,
            p_consent: false,
          });
        })
        .then(
          function (old) {
            return removeFile(ctx, old !== p ? old : null);
          },
          function (e) {
            // Refused by the server: the file just sent is removed, nothing stays without its record.
            return removeFile(ctx, p).then(function () {
              return Promise.reject(e);
            });
          }
        );
    });
  }
  function removeFile(ctx, p) {
    if (!p) return Promise.resolve();
    var c = ctx.client();
    delete urls[p];
    return Promise.resolve(c.storage.from(BUCKET).remove([p])).then(
      function () {},
      function () {}
    );
  }

  return {
    BUCKET: BUCKET,
    KINDS: KINDS,
    checkFile: checkFile,
    checkSize: checkSize,
    path: path,
    message: message,
    block: block,
    hydrate: hydrate,
    wire: wire,
  };
});
