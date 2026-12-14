/* FOLLOW tab of the Spectator View: « Mes joueurs » (up to three followed players), the card of the selected player and
 * the roster of the team, with a star to follow. The rules are in js/spectator-follow-model.js; what is followed is kept
 * on the device only (UI-SPECTATOR-FOLLOW-03, -29). Spec: TO_DO/UI-SPECTATOR-FOLLOW.md. */
(function () {
  'use strict';
  var P = window.VolleySpectatorParts,
    st = P.state,
    M = window.VolleyFollowModel,
    t = window.VolleyI18n.t,
    esc = window.VolleyDom.esc;
  if (!P || !M) return;
  var S = null,
    toast = null,
    addUntil = 0,
    addTimer = null,
    bound = false;

  function load() {
    if (S) return S;
    var r = M.parse(window.localStorage.getItem(M.KEY));
    if (r.warning) console.warn('Unreadable value ignored: ' + r.warning);
    S = r.state;
    return S;
  }
  function save() {
    try {
      window.localStorage.setItem(M.KEY, JSON.stringify(S));
    } catch (e) {
      /* storage full or unavailable: the choice lasts until the page is closed */
    }
  }
  function byNumber(a, b) {
    return (parseInt(a.number, 10) || 0) - (parseInt(b.number, 10) || 0);
  }
  function norm(p) {
    return {
      number: String(p.number),
      name: String(p.name || t('spectator.playerN', { n: p.number })),
      position: p.position || p.role || '',
      playerId: p.playerId != null ? p.playerId : p.id != null ? p.id : null,
    };
  }
  // The two rosters of the match shown. The opponent roster is not published (as built, only HOME has player actions).
  function rosters() {
    var out = { coach: null, HOME: [], AWAY: null };
    if (!st.raw) return out;
    try {
      out.coach = window.VolleyStatsAdapter.toCoachData(st.raw);
    } catch (e) {
      return out;
    }
    var m = (out.coach && out.coach.match) || {},
      has = function (p) {
        return p && p.number != null && p.number !== '';
      };
    out.HOME = ((m.team && m.team.roster) || []).filter(has).map(norm).sort(byNumber);
    var away = m.opponent && m.opponent.roster;
    out.AWAY = Array.isArray(away) && away.length ? away.filter(has).map(norm).sort(byNumber) : null;
    return out;
  }
  // ON_COURT / BENCH from the last closed rally, or null when the document cannot say (nothing is invented).
  function status(coach, team, p) {
    var V = window.VolleyPlayer,
      list = coach && coach.rallies;
    if (team !== 'HOME' || !V || !V.onCourt || !list || !list.length) return null;
    var last = list[list.length - 1];
    // A document without the line-up of the rally cannot say who is on court: no status, never a guess.
    if (!(last.onCourt && last.onCourt.length) && !(last.lineup && Object.keys(last.lineup).length)) return null;
    return V.onCourt(coach, last, p.number) ? 'ON' : 'BENCH';
  }
  function roleLabel(position) {
    var code = M.roleCode(position);
    return code ? t('spectator.follow.role.' + code) : '';
  }
  function statusLabel(s) {
    return s === 'ON' ? t('spectator.follow.onCourt') : s === 'BENCH' ? t('spectator.follow.bench') : '';
  }
  function slotStyle(slot) {
    return slot == null ? '' : ' style="--slot:' + M.SLOT_COLORS[slot] + '"';
  }
  function key(team, p) {
    return team + ':' + p.number;
  }

  function chipsHtml(R) {
    var s = load(),
      html = '';
    s.followed.forEach(function (f) {
      var p = (R[f.team] || []).filter(function (x) {
          return x.number === f.number;
        })[0] || { number: f.number, name: f.name, position: '' },
        sel = s.selected && s.selected.team === f.team && s.selected.number === f.number,
        stt = statusLabel(status(R.coach, f.team, p)),
        label = roleLabel(p.position);
      html +=
        '<div class="follow-chip' +
        (sel ? ' selected' : '') +
        '"' +
        slotStyle(f.slot) +
        '><button type="button" class="follow-body" data-follow-open="' +
        esc(key(f.team, p)) +
        '" aria-label="' +
        esc(t('spectator.follow.open', { name: p.name })) +
        '"><b>#' +
        esc(p.number) +
        ' ' +
        esc(p.name) +
        '</b><small>' +
        esc([label, stt].filter(Boolean).join(' · ')) +
        '</small></button><button type="button" class="follow-star on" data-follow-star="' +
        esc(key(f.team, p)) +
        '" aria-pressed="true" aria-label="' +
        esc(t('spectator.follow.unfollowAria', { name: p.name })) +
        '">★</button></div>';
    });
    if (s.followed.length < M.MAX)
      html +=
        '<button type="button" class="follow-chip add" data-follow-add>' + esc(t('spectator.follow.add')) + '</button>';
    return html;
  }
  function bannerHtml(R) {
    var s = load();
    if (!s.selected) return '';
    var p = (R[s.selected.team] || []).filter(function (x) {
      return x.number === s.selected.number;
    })[0];
    if (!p) return '';
    var f = M.find(s, s.selected.team, p),
      stt = statusLabel(status(R.coach, s.selected.team, p));
    return (
      '<section class="follow-banner"' +
      slotStyle(f ? f.slot : null) +
      '><span class="ghost" aria-hidden="true">' +
      esc(p.number) +
      '</span><span class="follow-badge">#' +
      esc(p.number) +
      '</span><div><div class="name">' +
      esc(p.name) +
      '</div><div class="meta">' +
      esc([roleLabel(p.position), stt].filter(Boolean).join(' · ')) +
      '</div></div></section>'
    );
  }
  function cardHtml(R, team, p) {
    var s = load(),
      f = M.find(s, team, p),
      sel = s.selected && s.selected.team === team && s.selected.number === p.number,
      stt = statusLabel(status(R.coach, team, p)),
      adding = Date.now() < addUntil;
    return (
      '<div class="follow-card' +
      (sel ? ' selected' : '') +
      (adding ? ' pulse' : '') +
      '"' +
      slotStyle(f ? f.slot : null) +
      '><button type="button" class="follow-body" data-follow-open="' +
      esc(key(team, p)) +
      '" aria-label="' +
      esc(t('spectator.follow.open', { name: p.name })) +
      '"><span class="num">' +
      esc(p.number) +
      '</span><span class="nm">' +
      esc(p.name) +
      '</span><small>' +
      esc(roleLabel(p.position)) +
      '</small><small>' +
      esc(stt) +
      '</small></button><button type="button" class="follow-star' +
      (f ? ' on' : '') +
      '" data-follow-star="' +
      esc(key(team, p)) +
      '" aria-pressed="' +
      (f ? 'true' : 'false') +
      '" aria-label="' +
      esc(t(f ? 'spectator.follow.unfollowAria' : 'spectator.follow.followAria', { name: p.name })) +
      '">' +
      (f ? '★' : '☆') +
      '</button></div>'
    );
  }

  function render() {
    var root = P.$('followRoot');
    if (!root) return;
    bind(root);
    var R = rosters(),
      s = load();
    if (!st.raw || !R.coach) {
      root.innerHTML = '<p class="follow-empty">' + esc(t('spectator.follow.noMatch')) + '</p>';
      return;
    }
    // A followed player that is no longer on a roster known now leaves the row (UI-SPECTATOR-FOLLOW-28).
    var pruned = M.prune(s, { HOME: R.HOME.length ? R.HOME : null, AWAY: R.AWAY });
    if (pruned.removed.length) {
      S = pruned.state;
      save();
      s = S;
      toast = { text: t('spectator.follow.gone'), undo: null };
    }
    var team = s.team === 'AWAY' && R.AWAY ? 'AWAY' : 'HOME',
      list = R[team] || [],
      adding = Date.now() < addUntil;
    root.innerHTML =
      '<div class="follow-label">' +
      esc(t('spectator.follow.mine')) +
      '</div>' +
      (adding ? '<p class="follow-hint" role="status">' + esc(t('spectator.follow.addHint')) + '</p>' : '') +
      '<div class="follow-chips">' +
      chipsHtml(R) +
      '</div>' +
      bannerHtml(R) +
      '<div class="follow-label">' +
      esc(t('spectator.follow.team')) +
      ' ' +
      esc(team) +
      ' · ' +
      list.length +
      '</div>' +
      (list.length
        ? '<div class="follow-roster">' +
          list
            .map(function (p) {
              return cardHtml(R, team, p);
            })
            .join('') +
          '</div>'
        : '<p class="follow-empty">' + esc(t('spectator.follow.noPlayers')) + '</p>') +
      '<div class="follow-seg" role="group" aria-label="' +
      esc(t('spectator.follow.team')) +
      '"><button type="button" data-follow-team="HOME" aria-pressed="' +
      (team === 'HOME') +
      '">' +
      esc(t('spectator.follow.teamHome')) +
      '</button><button type="button" data-follow-team="AWAY" aria-pressed="' +
      (team === 'AWAY') +
      '"' +
      (R.AWAY ? '' : ' disabled title="' + esc(t('spectator.follow.awayHidden')) + '"') +
      '>' +
      esc(t('spectator.follow.teamAway')) +
      '</button></div>' +
      (R.AWAY ? '' : '<p class="follow-note">' + esc(t('spectator.follow.awayHidden')) + '</p>') +
      '<div class="follow-toast" role="status" aria-live="polite"' +
      (toast ? '' : ' hidden') +
      '>' +
      (toast
        ? '<span>' +
          esc(toast.text) +
          '</span>' +
          (toast.undo ? '<button type="button" data-follow-undo>' + esc(t('spectator.follow.undo')) + '</button>' : '')
        : '') +
      '</div>';
  }

  function say(text, undoToken, ms) {
    toast = { text: text, undo: undoToken };
    window.clearTimeout(say.timer);
    say.timer = window.setTimeout(function () {
      toast = null;
      render();
    }, ms);
  }
  function player(R, k) {
    var parts = k.split(':'),
      team = parts[0],
      number = parts.slice(1).join(':'),
      list = R[team] || [],
      p = list.filter(function (x) {
        return x.number === number;
      })[0];
    if (!p) {
      var f = M.find(load(), team, { number: number });
      p = f ? { number: f.number, name: f.name, playerId: f.playerId, position: '' } : null;
    }
    return { team: team, p: p };
  }
  function toggleStar(k) {
    var R = rosters(),
      who = player(R, k);
    if (!who.p) return;
    var known = M.find(load(), who.team, who.p);
    if (known) {
      var r = M.unfollow(load(), who.team, who.p);
      S = r.state;
      save();
      say(t('spectator.follow.removed'), r.undo, 5000);
      return;
    }
    var f = M.follow(load(), who.team, who.p);
    if (f.result === 'FULL') {
      say(t('spectator.follow.full'), null, 3000);
      return;
    }
    S = f.state;
    save();
    addUntil = 0; // the add mode ends at the first follow (UI-SPECTATOR-FOLLOW-25)
    toast = null;
  }
  function bind(root) {
    if (bound) return;
    bound = true;
    root.addEventListener('click', function (e) {
      var el = e.target.closest(
        '[data-follow-star],[data-follow-open],[data-follow-add],[data-follow-team],[data-follow-undo]'
      );
      if (!el || el.disabled) return;
      if (el.hasAttribute('data-follow-star')) toggleStar(el.getAttribute('data-follow-star'));
      else if (el.hasAttribute('data-follow-open')) {
        var who = player(rosters(), el.getAttribute('data-follow-open'));
        if (who.p) {
          S = M.select(load(), who.team, who.p.number);
          save();
        }
      } else if (el.hasAttribute('data-follow-add')) {
        addUntil = Date.now() + 8000;
        window.clearTimeout(addTimer);
        addTimer = window.setTimeout(render, 8000);
      } else if (el.hasAttribute('data-follow-team')) {
        S = M.setTeam(load(), el.getAttribute('data-follow-team'));
        save();
      } else if (el.hasAttribute('data-follow-undo')) {
        if (toast && toast.undo) {
          S = M.undo(load(), toast.undo);
          save();
        }
        toast = null;
      }
      render();
    });
  }

  P.renderFollow = render;
})();
