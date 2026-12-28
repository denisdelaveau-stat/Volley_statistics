/* SUIVRE tab of the Spectator View, variant A « fiche joueur » (2026-12-28): the followed players (up to three) as
 * chips, one player card at a time (4 counts of successes and the player's highlights), the list of the team opened by
 * « + Suivre » to follow a player. The rules are in js/spectator-follow-model.js; what is followed is kept
 * on the device only (UI-SPECTATOR-FOLLOW-03, -29). Spec: docs/specs/UI-SPECTATOR-FOLLOW.md. */
(function () {
  'use strict';
  var P = window.VolleySpectatorParts,
    st = P.state,
    M = window.VolleyFollowModel,
    t = window.VolleyI18n.t,
    esc = window.VolleyDom.esc;
  if (!P || !M || !window.VolleyFollowStats) return;
  var AL = window.VolleyFollowAlerts,
    alertEngine = AL && AL.engine(),
    alertTimer = null,
    bannerTimer = null,
    sheetOpen = false,
    newTags = {},
    newTimer = null;
  var FS = window.VolleyFollowStats,
    showAll = false;
  var S = null,
    toast = null,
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
  // How the match was entered (UI-SPECTATOR-FOLLOW-123): SCORE (the score only: no player data, the tab is absent), PLAYER
  // (one player followed: match.focus.player) or FULL (the whole team). Capture v1 carries match.entryMode; a unified
  // document says detailLevel « basic » for the score only.
  function entryMode() {
    var m = (st.raw && st.raw.match) || {},
      mode = String(m.entryMode || '').toUpperCase();
    if (mode === 'SCORE' || mode === 'PLAYER') return mode;
    return String(m.detailLevel || '').toLowerCase() === 'basic' ? 'SCORE' : 'FULL';
  }
  function focusNumber() {
    var m = (st.raw && st.raw.match) || {},
      n = m.focus && m.focus.player;
    return entryMode() === 'PLAYER' && n != null && n !== '' ? String(n) : null;
  }
  // The tab is absent for a match with only the score; if it was open, the timeline takes its place.
  function showTab(on) {
    var tab = document.querySelector('[data-tab="follow"]'),
      nav = document.querySelector('.spectator-nav');
    if (!tab) return;
    tab.hidden = !on;
    if (nav) nav.classList.toggle('four-tabs', !on);
    if (!on && tab.getAttribute('aria-selected') === 'true') {
      var back = document.querySelector('[data-tab="live-timeline"]');
      if (back) back.click();
    }
  }
  // A match entered for one player: that player is followed and shown by default (nobody else has data).
  function followFocus(R) {
    var n = focusNumber(),
      p =
        n &&
        (R.HOME || []).filter(function (x) {
          return x.number === n;
        })[0];
    if (!p) return;
    var s = load(),
      next = M.find(s, 'HOME', p) ? s : M.follow(s, 'HOME', p).state;
    if (!next.selected || next.selected.team !== 'HOME' || next.selected.number !== p.number)
      next = M.select(next, 'HOME', p.number);
    if (next !== s) {
      S = next;
      save();
    }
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
  // ---- Highlight alerts (UI-SPECTATOR-FOLLOW-69 to -82) ----
  function alertsOn() {
    var a = load().alerts;
    return !!(a && a.on);
  }
  // Highlights of the followed HOME players, as the engine wants them.
  function alertItems(R) {
    var V = window.VolleyPlayer,
      out = [];
    if (!V || !R.coach) return out;
    var finished = !!(st.model && st.model.finished);
    load().followed.forEach(function (f) {
      if (f.team !== 'HOME') return;
      FS.highlights(V, R.coach, f.number, finished).forEach(function (h) {
        out.push({
          id: key(f.team, f) + ':' + h.id,
          player: key(f.team, f),
          type: h.type,
          k: h.k,
          set: h.set,
          scoreA: h.scoreA,
          scoreB: h.scoreB,
        });
      });
    });
    return out;
  }
  function alertText(a, who) {
    var name = '#' + who.number + ' ' + String(who.name).toUpperCase();
    return a.type === 'GROUP'
      ? t('spectator.follow.alert.group', { k: a.count, who: name })
      : t('spectator.follow.hl.' + a.type, { who: name, k: a.k });
  }
  function bannerEl() {
    var el = document.getElementById('followBanner');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'followBanner';
    el.className = 'follow-banner-alert';
    el.hidden = true;
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.addEventListener('click', function () {
      var k = el.getAttribute('data-player');
      el.hidden = true;
      if (!k) return;
      var who = player(rosters(), k);
      if (who.p) {
        S = M.select(load(), who.team, who.p.number);
        save();
      }
      location.hash = 'follow';
      render();
    });
    document.body.appendChild(el);
    return el;
  }
  function showAlert(a, who, slot) {
    var text = alertText(a, who),
      sub = t('spectator.follow.alert.sub', {
        set: a.set,
        a: a.scoreA == null ? '–' : a.scoreA,
        b: a.scoreB == null ? '–' : a.scoreB,
      }),
      el = bannerEl();
    el.style.setProperty('--slot', slot == null ? '#21e4df' : M.SLOT_COLORS[slot]);
    el.setAttribute('data-player', a.player);
    el.innerHTML = '<div class="t">' + esc(text) + '</div><div class="s">' + esc(sub) + '</div>';
    el.hidden = false;
    window.clearTimeout(bannerTimer);
    bannerTimer = window.setTimeout(function () {
      el.hidden = true;
    }, AL.BANNER_MS);
    // The same text as a system notification when the page is in the background and the spectator allowed it (-74).
    var s = load().alerts;
    if (
      s &&
      s.system &&
      document.hidden &&
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    ) {
      try {
        new Notification(text, { body: sub, silent: true, tag: 'follow-' + a.player });
      } catch (e) {
        /* a browser that refuses a page notification: the banner was shown */
      }
    }
  }
  function tickAlerts() {
    window.clearTimeout(alertTimer);
    if (!alertEngine) return;
    var a = alertEngine.due(Date.now());
    if (a) {
      var R = rosters(),
        who = player(R, a.player),
        f = who.p ? M.find(load(), who.team, who.p) : null;
      if (who.p && alertsOn()) showAlert(a, who.p, f ? f.slot : null);
    }
    var next = alertEngine.nextIn(Date.now());
    if (next != null) alertTimer = window.setTimeout(tickAlerts, next + 50);
  }
  function observeAlerts(R) {
    if (!alertEngine) return;
    var m = (R.coach && R.coach.match && (R.coach.match.id || R.coach.match.matchId)) || '';
    alertEngine.observe(alertItems(R), Date.now(), alertsOn(), String(m));
    tickAlerts();
  }
  function alertBarHtml() {
    if (!AL) return '';
    var on = alertsOn();
    return (
      '<div class="follow-alertbar"><span>' +
      (on ? '🔔 ' : '🔕 ') +
      esc(t(on ? 'spectator.follow.alert.on' : 'spectator.follow.alert.off')) +
      '</span><button type="button" class="follow-switch' +
      (on ? ' on' : '') +
      '" role="switch" aria-checked="' +
      on +
      '" aria-label="' +
      esc(t('spectator.follow.alert.title')) +
      '" data-follow-alerts></button></div>'
    );
  }
  function alertSheetHtml() {
    if (!sheetOpen) return '';
    return (
      '<div class="follow-dim" data-follow-alerts-cancel></div><div class="follow-sheet" role="dialog" aria-modal="true" aria-label="' +
      esc(t('spectator.follow.alert.title')) +
      '"><h3>' +
      esc(t('spectator.follow.alert.title')) +
      '</h3><p>' +
      esc(t('spectator.follow.alert.explain')) +
      '</p><p>' +
      esc(t('spectator.follow.alert.askSystem')) +
      '</p><button type="button" class="follow-btn pri" data-follow-alerts-system>' +
      esc(t('spectator.follow.alert.yesSystem')) +
      '</button><button type="button" class="follow-btn" data-follow-alerts-inapp>' +
      esc(t('spectator.follow.alert.inAppOnly')) +
      '</button></div>'
    );
  }
  function slotStyle(slot) {
    return slot == null ? '' : ' style="--slot:' + M.SLOT_COLORS[slot] + '"';
  }
  function key(team, p) {
    return team + ':' + p.number;
  }

  // The followed players as chips (number in the slot colour, first name); a tap opens the card of the player (-17).
  function chipsHtml(R) {
    var s = load(),
      html = '';
    s.followed.forEach(function (f) {
      if (focusNumber() && f.number !== focusNumber()) return;
      var p = (R[f.team] || []).filter(function (x) {
          return x.number === f.number;
        })[0] || { number: f.number, name: f.name, position: '' },
        sel = s.selected && s.selected.team === f.team && s.selected.number === f.number;
      html +=
        '<div class="follow-chip' +
        (sel ? ' selected' : '') +
        '"' +
        slotStyle(f.slot) +
        '><button type="button" class="follow-body" data-follow-open="' +
        esc(key(f.team, p)) +
        '" aria-pressed="' +
        !!sel +
        '" aria-label="' +
        esc(t('spectator.follow.open', { name: p.name })) +
        '"><span class="n">' +
        esc(p.number) +
        '</span><b>' +
        esc(firstName(p.name)) +
        '</b></button></div>';
    });
    return html;
  }
  function firstName(name) {
    return String(name).split(' ')[0];
  }
  // The drop box « + Suivre un joueur »: the HOME players not followed yet, by jersey number; shown only when there is
  // a place (three at most) and a player to choose (UI-SPECTATOR-FOLLOW-118). Choosing one follows it and shows its card.
  function pickHtml(R) {
    var s = load(),
      free = (R.HOME || []).filter(function (p) {
        return !M.find(s, 'HOME', p);
      });
    if (entryMode() !== 'FULL' || s.followed.length >= M.MAX || !free.length) return '';
    return (
      '<select class="follow-pick-select" id="followPick" data-follow-pick aria-label="' +
      esc(t('spectator.follow.add')) +
      '"><option value="">' +
      esc(t('spectator.follow.add')) +
      '</option>' +
      free
        .map(function (p) {
          var stt = statusLabel(status(R.coach, 'HOME', p));
          return (
            '<option value="' +
            esc(key('HOME', p)) +
            '">' +
            esc('#' + p.number + ' ' + p.name + ' · ' + [roleLabel(p.position), stt].filter(Boolean).join(' · ')) +
            '</option>'
          );
        })
        .join('') +
      '</select>'
    );
  }
  // The card of the selected player: ghost number, name, position and status, the star that follows or unfollows.
  function bannerHtml(R) {
    var s = load();
    if (!s.selected) return '';
    var p = (R[s.selected.team] || []).filter(function (x) {
      return x.number === s.selected.number;
    })[0];
    if (!p) return '';
    var f = M.find(s, s.selected.team, p),
      stt = statusLabel(status(R.coach, s.selected.team, p)),
      k = key(s.selected.team, p);
    return (
      '<div class="follow-card-a"><section class="follow-banner"' +
      slotStyle(f ? f.slot : null) +
      '><span class="ghost" aria-hidden="true">' +
      esc(p.number) +
      '</span><div class="name">' +
      esc(p.name) +
      '</div><div class="meta">' +
      esc(roleLabel(p.position)) +
      '</div>' +
      (stt
        ? '<div class="follow-stt' +
          (status(R.coach, s.selected.team, p) === 'ON' ? ' on' : '') +
          '">' +
          esc(stt) +
          '</div>'
        : '') +
      (focusNumber()
        ? ''
        : '<button type="button" class="follow-cta' +
          (f ? ' on' : '') +
          '" data-follow-star="' +
          esc(k) +
          '" aria-pressed="' +
          !!f +
          '" aria-label="' +
          esc(t(f ? 'spectator.follow.unfollowAria' : 'spectator.follow.followAria', { name: p.name })) +
          '">' +
          (f ? '★ ' + esc(t('spectator.follow.following')) : '☆ ' + esc(t('spectator.follow.follow'))) +
          '</button>') +
      '</section>' +
      detailHtml(R, s.selected.team, p) +
      '</div>'
    );
  }
  // The set shown: the live one, else the last one played.
  function shownSet(coach) {
    var n = st.model && st.model.currentSet;
    if (n != null) return +n;
    var r = (coach.rallies || [])[(coach.rallies || []).length - 1];
    return r ? +r.set || 1 : 1;
  }
  // The items published in the last 60 seconds and not seen yet (-51): what the player already had when first shown
  // is not new; nothing is new once the match is finished (-56).
  function freshIds(k, hl, finished) {
    var known = newTags[k],
      now = Date.now(),
      out = {},
      soonest = null;
    if (!known) {
      known = newTags[k] = {};
      hl.forEach(function (h) {
        known[h.id] = 0;
      });
    }
    hl.forEach(function (h) {
      if (!(h.id in known)) known[h.id] = now;
      var at = known[h.id];
      if (!finished && at && now - at < 60000) {
        out[h.id] = true;
        var left = 60000 - (now - at);
        soonest = soonest == null ? left : Math.min(soonest, left);
      }
    });
    window.clearTimeout(newTimer);
    if (soonest != null) newTimer = window.setTimeout(render, soonest + 50);
    return out;
  }
  var SHOWN = 5;
  // « Ses moments forts », newest first: what, the set and the score after the point; five, then « Voir tout (n) ».
  function momentsHtml(hl, fresh) {
    var list = showAll ? hl : hl.slice(0, SHOWN);
    return (
      '<section class="follow-moments"><div class="follow-label">' +
      esc(t('spectator.follow.highlights')) +
      '</div>' +
      (hl.length
        ? '<ul class="follow-feed">' +
          list
            .map(function (h) {
              return (
                '<li><span class="when">' +
                esc(t('spectator.follow.momentSet', { set: h.set })) +
                '</span><span class="what">' +
                esc(t('spectator.follow.moment.' + h.type, { k: h.k })) +
                (fresh[h.id] ? '<span class="follow-new">' + esc(t('spectator.follow.new')) + '</span>' : '') +
                '</span><span class="sc">' +
                esc((h.scoreA == null ? '–' : h.scoreA) + '–' + (h.scoreB == null ? '–' : h.scoreB)) +
                '</span></li>'
              );
            })
            .join('') +
          '</ul>' +
          (hl.length > SHOWN
            ? '<button type="button" class="follow-more" data-follow-more aria-expanded="' +
              showAll +
              '">' +
              esc(showAll ? t('spectator.follow.showLess') : t('spectator.follow.showAll', { n: hl.length })) +
              '</button>'
            : '')
        : '<p class="follow-empty">' + esc(t('spectator.follow.hlNone')) + '</p>') +
      '</section>'
    );
  }
  // Counts of successes only (-40): never an attempt, a total, a percentage or an error, so that nothing of the player can
  // be read as a weakness by an opponent.
  function detailHtml(R, team, p) {
    var s = load(),
      coach = R.coach,
      V = window.VolleyPlayer;
    if (!V || !V.stats || team !== 'HOME') return '';
    var set = shownSet(coach),
      scopeSet = s.scope === 'set',
      scope = scopeSet ? { kind: 'set', set: set } : { kind: 'match' },
      roleCode = M.roleCode(p.position),
      finished = !!(st.model && st.model.finished),
      notStarted = !(coach.rallies && coach.rallies.length),
      tiles = FS.tiles(V, coach, p.number, roleCode, scope),
      hl = FS.highlights(V, coach, p.number, finished, { digs: true });
    // Before the match, or for a player not known to have been in it: « – », never an invented zero (-55, -58).
    if (notStarted || !FS.known(V, coach, p.number))
      tiles = FS.tileIds(roleCode).map(function (id) {
        return { id: id, value: '–' };
      });
    var fresh = freshIds(key(team, p), hl, finished);
    return (
      '<div class="follow-figures"><div class="follow-seg" role="group" aria-label="' +
      esc(t('spectator.follow.scope')) +
      '"><button type="button" data-follow-scope="match" aria-pressed="' +
      !scopeSet +
      '">' +
      esc(t('spectator.follow.scopeMatch')) +
      '</button><button type="button" data-follow-scope="set" aria-pressed="' +
      scopeSet +
      '">' +
      esc(t('spectator.follow.scopeSet', { set: set })) +
      '</button></div>' +
      (tiles.length
        ? '<div class="follow-tiles">' +
          tiles
            .map(function (x) {
              return (
                '<div class="follow-tile"><b>' +
                esc(x.value) +
                '</b><span>' +
                esc(t('spectator.follow.tile.' + x.id)) +
                '</span></div>'
              );
            })
            .join('') +
          '</div>'
        : '') +
      '</div>' +
      momentsHtml(hl, fresh)
    );
  }

  function render() {
    var root = P.$('followRoot');
    if (!root) return;
    bind(root);
    var R = rosters();
    showTab(!st.raw || entryMode() !== 'SCORE');
    if (!st.raw || !R.coach) {
      root.innerHTML = '<p class="follow-empty">' + esc(t('spectator.follow.noMatch')) + '</p>';
      return;
    }
    if (entryMode() === 'SCORE') {
      root.innerHTML = '';
      return;
    }
    followFocus(R);
    // A followed player that is no longer on a roster known now leaves the row (UI-SPECTATOR-FOLLOW-28).
    var pruned = M.prune(load(), { HOME: R.HOME.length ? R.HOME : null, AWAY: R.AWAY });
    if (pruned.removed.length) {
      S = pruned.state;
      save();
      toast = { text: t('spectator.follow.gone'), undo: null };
    }
    observeAlerts(R);
    var card = bannerHtml(R),
      full = entryMode() === 'FULL' && load().followed.length >= M.MAX,
      pick = pickHtml(R);
    root.innerHTML =
      '<div class="follow-top"><div class="follow-chips">' +
      chipsHtml(R) +
      pick +
      '</div>' +
      (isFixture() ? '<span class="follow-demo">' + esc(t('spectator.follow.demo')) + '</span>' : '') +
      '</div>' +
      (full ? '<p class="follow-caption">' + esc(t('spectator.follow.captionFull', { n: M.MAX })) + '</p>' : '') +
      (card ||
        '<p class="follow-pick">' +
          esc(t(pick || focusNumber() ? 'spectator.follow.pick' : 'spectator.follow.noPlayers')) +
          '</p>') +
      alertSheetHtml() +
      '<div class="follow-toast" role="status" aria-live="polite"' +
      (toast ? '' : ' hidden') +
      '>' +
      (toast
        ? '<span>' +
          esc(toast.text) +
          '</span>' +
          (toast.undo ? '<button type="button" data-follow-undo>' + esc(t('spectator.follow.undo')) + '</button>' : '')
        : '') +
      '</div>' +
      alertBarHtml() +
      '<p class="follow-foot">' +
      esc(t('spectator.follow.footer')) +
      '</p>';
    holdSheetFocus(root);
  }
  // The alert sheet keeps the keyboard while it is open; Escape cancels it; closed, the focus goes back to the switch.
  var sheetHold = null;
  function holdSheetFocus(root) {
    if (sheetOpen && !sheetHold)
      sheetHold = window.VolleyDom.holdFocus(
        function () {
          return root.querySelector('.follow-sheet');
        },
        function () {
          sheetOpen = false;
          render();
        },
        {
          back: function () {
            return root.querySelector('[data-follow-alerts]');
          },
        }
      );
    else if (sheetOpen) sheetHold.refocus();
    else if (sheetHold) {
      sheetHold.release();
      sheetHold = null;
    }
  }
  function isFixture() {
    return !!(st.raw && st.raw.match && st.raw.match.status === 'TEST_FIXTURE');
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
    // A player followed from the drop box is also the one shown (-25).
    S = M.select(S, who.team, who.p.number);
    save();
    toast = null;
  }
  function bind(root) {
    if (bound) return;
    bound = true;
    root.addEventListener('click', function (e) {
      var el = e.target.closest(
        '[data-follow-star],[data-follow-open],[data-follow-more],[data-follow-undo],[data-follow-scope],[data-follow-alerts],[data-follow-alerts-system],[data-follow-alerts-inapp],[data-follow-alerts-cancel]'
      );
      if (!el || el.disabled) return;
      if (el.hasAttribute('data-follow-star')) toggleStar(el.getAttribute('data-follow-star'));
      else if (el.hasAttribute('data-follow-open')) {
        var who = player(rosters(), el.getAttribute('data-follow-open'));
        if (who.p) {
          S = M.select(load(), who.team, who.p.number);
          save();
          showAll = false;
        }
      } else if (el.hasAttribute('data-follow-more')) {
        showAll = !showAll;
      } else if (el.hasAttribute('data-follow-alerts')) {
        var al = load().alerts || {};
        if (al.on) S = M.setAlerts(load(), { on: false });
        else if (al.seen) S = M.setAlerts(load(), { on: true });
        else sheetOpen = true;
        save();
      } else if (el.hasAttribute('data-follow-alerts-system') || el.hasAttribute('data-follow-alerts-inapp')) {
        var wantSystem = el.hasAttribute('data-follow-alerts-system');
        S = M.setAlerts(load(), { on: true, system: wantSystem, seen: true });
        save();
        sheetOpen = false;
        if (wantSystem && typeof Notification !== 'undefined' && Notification.permission === 'default') {
          try {
            Notification.requestPermission();
          } catch (e) {
            /* the in-app banners still work (-71) */
          }
        }
      } else if (el.hasAttribute('data-follow-alerts-cancel')) {
        sheetOpen = false;
      } else if (el.hasAttribute('data-follow-scope')) {
        S = M.setScope(load(), el.getAttribute('data-follow-scope'));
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
    // The drop box: choosing a player follows it and shows its card.
    root.addEventListener('change', function (e) {
      var sel = e.target.closest('[data-follow-pick]');
      if (!sel || !sel.value) return;
      toggleStar(sel.value);
      render();
    });
  }

  P.renderFollow = render;
  // « Voir le contexte › » of a player insight of What Matters Now (UI-SPECTATOR-NOW-43): FOLLOW on that HOME player.
  P.openFollowPlayer = function (number) {
    var who = player(rosters(), 'HOME:' + number);
    if (who.p) {
      S = M.select(load(), who.team, who.p.number);
      save();
    }
    var tab = document.querySelector('[data-tab="follow"]');
    if (tab) tab.click();
    else render();
  };
})();
