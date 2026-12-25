/* Volley Horizon administration: the logo of the club, the photo of a team and the photo of a player, used by the MVP
 * card (UI-COACH-MVP M4b, variant A of 2026-12-22: in the existing sheets of the console). The files go to the private
 * storage bucket « club-media » under the folder of the club (supabase/migrations/019_club_media.sql); the server
 * function admin_set_media records the path and, for a photo, the date of the consent. Pure checks at the top (tested in
 * Node), page helpers below. French only, like the console.
 * Spec: docs/specs/UI-ADMIN.md. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VolleyAdminMedia = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';

  var BUCKET = 'club-media';
  var MAX_BYTES = 5 * 1024 * 1024;
  var TYPES = ['image/png', 'image/jpeg', 'image/webp'];
  // What each kind needs: the smallest size, the consent, the texts of the block.
  var KINDS = {
    CLUB: {
      minW: 200,
      minH: 200,
      consent: false,
      prefix: 'logo',
      svg: true,
      hint: 'PNG ou SVG, fond transparent gardé. Toutes les équipes du club l’utilisent ; il remplace le nom du club sur la carte MVP.',
      size: '200 px au minimum',
    },
    TEAM: {
      minW: 1080,
      minH: 0,
      consent: true,
      prefix: 'team',
      svg: false,
      hint: 'Photo de l’équipe pour la carte MVP « Toute l’équipe ».',
      size: '1080 px de large au minimum · JPEG ou PNG',
      agree:
        'Les joueurs sur la photo (ou leurs parents s’ils ont moins de 15 ans) acceptent son usage sur la carte MVP.',
    },
    PLAYER: {
      minW: 0,
      minH: 1000,
      consent: true,
      prefix: 'player',
      svg: false,
      hint: 'Un PNG déjà détouré (fond transparent) donne le meilleur rendu ; une photo normale est fondue dans le dégradé.',
      size: '1000 px de haut au minimum',
      agree: 'Le joueur (ou ses parents s’il a moins de 15 ans) accepte l’usage de sa photo sur la carte MVP.',
    },
  };
  var ERRORS = {
    TYPE: 'Format non accepté : PNG, JPEG ou WebP (SVG pour le logo).',
    HEAVY: 'Fichier trop lourd : 5 Mo au maximum.',
    SMALL: 'Image trop petite',
    CONSENT: 'Cochez d’abord la case de consentement.',
    CONSENT_NEEDED: 'Le consentement est obligatoire pour une photo.',
    UPLOAD: 'L’envoi du fichier a échoué. Réessayez.',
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
  function day(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return '';
    var p = function (n) {
      return (n < 10 ? '0' : '') + n;
    };
    return p(d.getDate()) + '/' + p(d.getMonth() + 1) + '/' + d.getFullYear();
  }

  // ------------------------------------------------------------------------------------------ page
  var urls = {}; // signed URLs already asked, by path (valid one hour)

  // The block of one target. o: { kind, id, path, consentAt, esc }.
  // « ? » that shows a text on hover or after a click (the click is handled by admin.js).
  function help(text, esc) {
    return (
      '<span class="ad-help"><button type="button" class="ad-help-btn" aria-expanded="false" aria-label="Aide">?</button>' +
      '<span class="ad-help-tip" role="tooltip">' +
      esc(text) +
      '</span></span>'
    );
  }
  function block(o) {
    var k = KINDS[o.kind],
      esc = o.esc,
      has = !!o.path;
    var prev = has
      ? '<img alt="" data-media-src="' + esc(o.path) + '">'
      : '<span>' + (o.kind === 'CLUB' ? 'Aucun logo' : 'Aucune photo') + '</span>';
    var status = has ? (k.consent ? 'Consentement donné le ' + esc(day(o.consentAt)) : 'Logo enregistré') : esc(k.size);
    // A photo already there: « Remplacer » first opens the consent for the new photo (hidden until then).
    var later = has && k.consent;
    var agree = k.consent
      ? '<label class="ad-media-agree"' +
        (later ? ' hidden' : '') +
        '><input type="checkbox" data-media-agree aria-label="' +
        esc(k.agree) +
        '"> <span>Consentement</span> ' +
        help(k.agree, esc) +
        '</label>'
      : '';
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
      agree +
      '<div class="ad-media-btns">' +
      (later ? '<button class="ad-btn ghost sm" data-media-replace>Remplacer</button>' : '') +
      '<label class="ad-btn ghost sm ad-media-pick' +
      (k.consent ? ' off' : '') +
      '"' +
      (later ? ' hidden' : '') +
      '>' +
      (later
        ? 'Choisir la nouvelle photo'
        : has
          ? 'Remplacer'
          : o.kind === 'CLUB'
            ? 'Ajouter le logo'
            : 'Ajouter une photo') +
      '<input type="file" hidden accept="' +
      accept +
      '"' +
      (k.consent ? ' disabled' : '') +
      '></label>' +
      (has ? '<button class="ad-btn ghost sm danger" data-media-del>Supprimer</button>' : '') +
      '</div></div></div>'
    );
  }

  // Signed URLs for the previews and the avatars drawn by the page ([data-media-src] on an img, [data-media-bg] on a
  // box).
  function hydrate(scope, client) {
    var c = client();
    if (!c || !c.storage) return;
    var nodes = scope.querySelectorAll('[data-media-src],[data-media-bg]');
    Array.prototype.forEach.call(nodes, function (el) {
      var p = el.getAttribute('data-media-src') || el.getAttribute('data-media-bg');
      signed(c, p).then(function (url) {
        if (!url) return;
        if (el.hasAttribute('data-media-src')) el.src = url;
        else {
          el.style.backgroundImage = 'url("' + url.replace(/"/g, '%22') + '")';
          el.classList.add('photo');
        }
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
        agree = box.querySelector('[data-media-agree]'),
        pick = box.querySelector('.ad-media-pick'),
        del = box.querySelector('[data-media-del]'),
        replace = box.querySelector('[data-media-replace]');
      if (replace)
        replace.onclick = function () {
          replace.hidden = true;
          agree.parentNode.hidden = false;
          pick.hidden = false;
          agree.focus();
        };
      if (agree)
        agree.onchange = function () {
          input.disabled = !agree.checked;
          pick.classList.toggle('off', !agree.checked);
        };
      var send = function (file) {
        if (KINDS[kind].consent && !(agree && agree.checked)) return ctx.toast(message('CONSENT'), true);
        upload(ctx, kind, id, file).then(
          function () {
            ctx.toast('Enregistré');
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
          var what = kind === 'CLUB' ? 'le logo du club' : 'cette photo';
          if (!root.confirm('Supprimer ' + what + ' ? Le fichier est effacé du serveur.')) return;
          ctx.call('admin_set_media', { p_kind: kind, p_id: id, p_path: null, p_consent: false }).then(function (old) {
            return removeFile(ctx, old).then(function () {
              ctx.toast('Supprimé');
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
            p_consent: !!KINDS[kind].consent,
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
    day: day,
    block: block,
    hydrate: hydrate,
    wire: wire,
  };
});
