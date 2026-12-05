/* VolleyLive — shared player building blocks (spec TO_DO/UI-PLAYER-CARD.md, 4.3 to 4.8).
   Spec: docs/specs/UI-PLAYER-CARD.md (draft in TO_DO/ until the player sheet ships).

   Step 2a: one role vocabulary and the court zone label for every screen (-20 to -22, decision D6).
     VolleyPlayerUI.roleShort(position)  -> chip code: FR Pa, R4, C, Po, L / EN S, OH, MB, OPP, L
     VolleyPlayerUI.roleLong(position)   -> label: FR Passeur, R4, Central, Pointu, Libero / EN Setter, OH, MB, OPP, Libero
     VolleyPlayerUI.zone(n)              -> « Zone n »
     VolleyPlayerUI.chip(player, options) -> chip HTML (step 2b, css/player-card.css)
   `position` is any role value of the data: roster value (setter, oh, mb, opp, libero), unified JSON code (SET, OH,
   MB, OPP, LIB) or role code (S, L). An unknown value is returned in capitals, an empty one as « — ». */
(function (root) {
  'use strict';
  var KEY = {
    set: 'S',
    setter: 'S',
    s: 'S',
    oh: 'OH',
    mb: 'MB',
    opp: 'OPP',
    opposite: 'OPP',
    lib: 'L',
    libero: 'L',
    l: 'L',
  };
  function t(key, params) {
    return root.VolleyI18n ? root.VolleyI18n.t(key, params) : key;
  }
  function code(position) {
    return KEY[String(position == null ? '' : position).toLowerCase()] || null;
  }
  function label(kind, position) {
    var c = code(position);
    if (c) return t('player.' + kind + '.' + c);
    var raw = String(position == null ? '' : position).trim();
    return raw ? raw.toUpperCase() : '—';
  }
  function esc(v) {
    if (root.VolleyDom && root.VolleyDom.esc) return root.VolleyDom.esc(v);
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var SIZES = ['xs', 'sm', 'md', 'lg'];
  // Chip of a player (-26 to -32): the jersey number in a circle of the role colour, then the optional name, role code
  // and zone. player = { number, name, position | role }; options = { size: 'xs' | 'sm' | 'md' | 'lg' (default sm),
  // name, role, zone (1 to 6), status, button (opens the sheet), label (accessible name of the button), attrs }.
  // The role is always written (role code in the text, or the long label in the accessible name), never colour alone.
  function chip(player, options) {
    player = player || {};
    options = options || {};
    var size = SIZES.indexOf(options.size) >= 0 ? options.size : 'sm',
      position = player.position != null && player.position !== '' ? player.position : player.role,
      c = code(position),
      number = player.number == null || player.number === '' ? '—' : String(player.number),
      text = '';
    if (options.name && player.name) text += '<span class="pc-chip-name">' + esc(player.name) + '</span>';
    if (options.role) text += '<span class="pc-chip-role">' + esc(label('roleShort', position)) + '</span>';
    if (options.zone != null && options.zone !== '')
      text +=
        '<span class="pc-chip-zone">' +
        esc(t('player.zone', { zone: String(options.zone).replace(/^p/i, '') })) +
        '</span>';
    var name = '#' + number + (player.name ? ' ' + player.name : '') + (c ? ' · ' + label('roleLong', position) : ''),
      tag = options.button ? 'button' : 'span',
      attrs =
        ' class="pc-chip pc-chip-' +
        size +
        ' pc-role-' +
        (c || 'none') +
        '"' +
        ' data-player-chip="' +
        esc(number) +
        '"' +
        (c ? ' data-player-role="' + c + '"' : '') +
        (options.status ? ' data-status="' + esc(options.status) + '"' : '') +
        (options.button
          ? ' type="button" aria-label="' + esc(options.label || name) + '"'
          : options.role
            ? ''
            : ' title="' + esc(name) + '"') +
        (options.attrs || '');
    return (
      '<' +
      tag +
      attrs +
      '><span class="pc-chip-dot"' +
      (options.button || options.role ? ' aria-hidden="true"' : ' aria-label="' + esc(name) + '"') +
      '>' +
      esc(number) +
      '</span>' +
      (text ? '<span class="pc-chip-text">' + text + '</span>' : '') +
      '</' +
      tag +
      '>'
    );
  }

  root.VolleyPlayerUI = {
    chip: chip,
    roleCode: code,
    roleShort: function (position) {
      return label('roleShort', position);
    },
    roleLong: function (position) {
      return label('roleLong', position);
    },
    zone: function (n) {
      return t('player.zone', { zone: n == null || n === '' ? '—' : String(n).replace(/^p/i, '') });
    },
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
