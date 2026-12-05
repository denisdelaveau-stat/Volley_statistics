/* VolleyLive — shared player building blocks (spec TO_DO/UI-PLAYER-CARD.md, 4.3 to 4.8).
   Spec: docs/specs/UI-PLAYER-CARD.md (draft in TO_DO/ until the player sheet ships).

   Step 2a: one role vocabulary and the court zone label for every screen (-20 to -22, decision D6).
     VolleyPlayerUI.roleShort(position)  -> chip code: FR Pa, R4, C, Po, L / EN S, OH, MB, OPP, L
     VolleyPlayerUI.roleLong(position)   -> label: FR Passeur, R4, Central, Pointu, Libero / EN Setter, OH, MB, OPP, Libero
     VolleyPlayerUI.zone(n)              -> « Zone n »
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
  root.VolleyPlayerUI = {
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
