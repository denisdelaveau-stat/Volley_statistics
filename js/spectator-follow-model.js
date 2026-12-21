/* Followed players of the Spectator View (UI-SPECTATOR-FOLLOW-17 to -30): the pure rules of the « Mes joueurs » row.
 * At most three players, one slot each, the slot colour belongs to the slot, an unfollow can be undone, the whole state
 * is a small versioned value kept on the device only. No DOM here: js/spectator-follow.js draws it.
 * Spec: docs/specs/UI-SPECTATOR-FOLLOW.md. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VolleyFollowModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  var KEY = 'volleySpectator.follow.v1',
    MAX = 3,
    // Slot colours (UI-SPECTATOR-FOLLOW-19): they identify a player, they never say how the player performs.
    SLOT_COLORS = ['#21e4df', '#b497f5', '#ffd15b'],
    ROLE = {
      OPP: 'OPP',
      OPPOSITE: 'OPP',
      OH: 'OH',
      OUTSIDE: 'OH',
      MB: 'MB',
      MIDDLE: 'MB',
      S: 'S',
      SET: 'S',
      SETTER: 'S',
      L: 'L',
      LIB: 'L',
      LIBERO: 'L',
    };

  // The alert switch (UI-SPECTATOR-FOLLOW-69, -71): off by default; `seen` = the first-activation explanation was shown,
  // `system` = the spectator also wants system notifications.
  function noAlerts() {
    return { on: false, system: false, seen: false };
  }
  function empty() {
    return { version: 1, followed: [], selected: null, team: 'HOME', scope: 'match', alerts: noAlerts() };
  }
  // The value read from the storage: an unreadable one gives the empty default and a warning (UI-SPECTATOR-FOLLOW-29).
  function parse(text) {
    if (text == null || text === '') return { state: empty(), warning: null };
    try {
      var v = JSON.parse(text);
      if (!v || v.version !== 1 || !Array.isArray(v.followed)) throw new Error('shape');
      var used = {},
        followed = [];
      v.followed.forEach(function (f) {
        if (!f || f.number == null || (f.team !== 'HOME' && f.team !== 'AWAY')) return;
        var slot = f.slot;
        if (slot == null || slot < 0 || slot >= MAX || used[slot]) return;
        used[slot] = true;
        followed.push({
          slot: slot,
          team: f.team,
          number: String(f.number),
          playerId: f.playerId == null ? null : String(f.playerId),
          name: String(f.name || ''),
        });
      });
      followed.sort(function (a, b) {
        return a.slot - b.slot;
      });
      var sel =
        v.selected && v.selected.number != null
          ? { team: v.selected.team === 'AWAY' ? 'AWAY' : 'HOME', number: String(v.selected.number) }
          : null;
      return {
        state: {
          version: 1,
          followed: followed,
          selected: sel,
          team: v.team === 'AWAY' ? 'AWAY' : 'HOME',
          scope: v.scope === 'set' ? 'set' : 'match',
          alerts: {
            on: !!(v.alerts && v.alerts.on),
            system: !!(v.alerts && v.alerts.system),
            seen: !!(v.alerts && v.alerts.seen),
          },
        },
        warning: null,
      };
    } catch (e) {
      return { state: empty(), warning: KEY };
    }
  }
  function copy(state) {
    return JSON.parse(JSON.stringify(state));
  }
  // A player is matched by playerId when both have one, else by number within the team (O13).
  function same(f, team, player) {
    if (f.team !== team) return false;
    if (f.playerId != null && player.playerId != null) return f.playerId === String(player.playerId);
    return f.number === String(player.number);
  }
  function find(state, team, player) {
    for (var i = 0; i < state.followed.length; i++) if (same(state.followed[i], team, player)) return state.followed[i];
    return null;
  }
  function freeSlot(state) {
    for (var s = 0; s < MAX; s++)
      if (
        !state.followed.some(function (f) {
          return f.slot === s;
        })
      )
        return s;
    return -1;
  }
  // result: FOLLOWED, ALREADY (nothing changes) or FULL (the fourth player is refused, UI-SPECTATOR-FOLLOW-26).
  function follow(state, team, player, preferredSlot) {
    var next = copy(state),
      known = find(next, team, player);
    if (known) return { state: next, result: 'ALREADY', slot: known.slot };
    var slot =
      preferredSlot != null &&
      !next.followed.some(function (f) {
        return f.slot === preferredSlot;
      })
        ? preferredSlot
        : freeSlot(next);
    if (slot < 0) return { state: next, result: 'FULL', slot: null };
    next.followed.push({
      slot: slot,
      team: team,
      number: String(player.number),
      playerId: player.playerId == null ? null : String(player.playerId),
      name: String(player.name || ''),
    });
    next.followed.sort(function (a, b) {
      return a.slot - b.slot;
    });
    return { state: next, result: 'FOLLOWED', slot: slot };
  }
  // Frees the slot and gives what is needed to undo (UI-SPECTATOR-FOLLOW-27).
  function unfollow(state, team, player) {
    var next = copy(state),
      known = find(next, team, player);
    if (!known) return { state: next, undo: null };
    next.followed = next.followed.filter(function (f) {
      return f !== known;
    });
    return {
      state: next,
      undo: {
        team: team,
        player: { number: known.number, playerId: known.playerId, name: known.name },
        slot: known.slot,
      },
    };
  }
  function undo(state, token) {
    if (!token) return copy(state);
    return follow(state, token.team, token.player, token.slot).state;
  }
  function select(state, team, number) {
    var next = copy(state);
    next.selected = number == null ? null : { team: team, number: String(number) };
    return next;
  }
  // The scope of the tiles: the whole match or the set shown (UI-SPECTATOR-FOLLOW-39).
  function setScope(state, scope) {
    var next = copy(state);
    next.scope = scope === 'set' ? 'set' : 'match';
    return next;
  }
  function setAlerts(state, patch) {
    var next = copy(state),
      a = Object.assign(noAlerts(), next.alerts || {}, patch || {});
    next.alerts = { on: !!a.on, system: !!a.system, seen: !!a.seen };
    return next;
  }
  function setTeam(state, team) {
    var next = copy(state);
    next.team = team === 'AWAY' ? 'AWAY' : 'HOME';
    return next;
  }
  // The followed players that are no longer in the rosters (hidden by the club, left the roster) leave the row
  // (UI-SPECTATOR-FOLLOW-28). rosters = { HOME: [players], AWAY: [players] or null when not published }.
  function prune(state, rosters) {
    var next = copy(state),
      removed = [];
    next.followed = next.followed.filter(function (f) {
      var list = rosters[f.team];
      if (!list) return true; // the roster of that team is not known now: nothing is removed on a guess
      var ok = list.some(function (p) {
        return same(f, f.team, p);
      });
      if (!ok) removed.push(f);
      return ok;
    });
    return { state: next, removed: removed };
  }
  // The public position code of a player: OPP, OH, MB, S, L or null (no code is invented, UI-SPECTATOR-FOLLOW-07).
  function roleCode(position) {
    return ROLE[String(position || '').toUpperCase()] || null;
  }

  return {
    KEY: KEY,
    MAX: MAX,
    SLOT_COLORS: SLOT_COLORS,
    empty: empty,
    parse: parse,
    find: find,
    follow: follow,
    unfollow: unfollow,
    undo: undo,
    select: select,
    setTeam: setTeam,
    setScope: setScope,
    setAlerts: setAlerts,
    prune: prune,
    roleCode: roleCode,
  };
});
