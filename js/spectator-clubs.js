/* The directory « Clubs » of the Spectator View (spectator onboarding S4, SYS-SHARE-47, UI-SPECTATOR-18). Opened by
 * « spectator.html#clubs » (the card « 🏐 CLUBS » of the home): no account, no link. Mock-up 2B: the live matches of the
 * public teams first, with their score (a tap watches the match), then the listed clubs A → Z, searched by name or city.
 * A club page lists its PUBLIC teams only, with « REGARDER » when one plays and « 🔔 SUIVRE » (js/spectator-notify.js:
 * the sign-in sheet for a visitor, follow_public_team once signed in). Reads club_directory() and club_public_page()
 * (migration 013); the club page asks with the account when signed in, to show what is already followed.
 * The address of a club page is « #clubs&c={slug} », and « &t={slug} » for one of its teams (P3, migration 022): a
 * slug is read back with public_address(); an id (older links) still works and is replaced by the slug once loaded.
 *   VolleySpectatorClubs.start({ client, club, team, open }), .hide()
 * Spec: docs/specs/UI-SPECTATOR.md (UI-SPECTATOR-18), SYS-SHARE. */
(function () {
  'use strict';
  var t = window.VolleyI18n.t,
    esc = window.VolleyDom.esc,
    REFRESH_MS = 30000;
  var state = null, // { client, open, clubs, page, query, message, timer }
    lastClub = ''; // the club page left for a match: shown again on the way back

  function A() {
    var acc = window.VolleyAccount;
    return acc && acc.configured && acc.configured() ? acc : null;
  }
  function signedIn() {
    var acc = A();
    return !!(acc && acc.signedIn());
  }
  // The signed-in mark only: a visitor sees nothing (a « guest » tag looked like a button and did nothing).
  function badge() {
    return signedIn() ? '<span class="clubs-session on">' + esc(t('spectator.clubs.signedIn')) + '</span>' : '';
  }
  function fold(s) {
    return String(s || '')
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase();
  }
  // « Biot U15_vs_Nice_2026-12-18 » → « Biot U15 – Nice »
  function teams(title) {
    var parts = String(title || '').split('_vs_');
    return parts.length > 1 ? parts[0] + ' – ' + parts[1].replace(/_\d{4}-\d{2}-\d{2}$/, '') : String(title || '');
  }
  function score(sc) {
    return sc && sc.a != null && sc.b != null ? esc(sc.a) + ' : ' + esc(sc.b) : '';
  }
  function scoreSub(sc) {
    return sc && sc.set ? t('spectator.club.set', { set: sc.set, a: sc.a, b: sc.b }) : t('spectator.club.started');
  }

  var Mark = window.VolleyMatchMark; // who entered a match: the staff or a supporter
  function screen() {
    var el = document.getElementById('clubsScreen');
    if (el) return el;
    el = document.createElement('section');
    el.id = 'clubsScreen';
    el.className = 'clubs-screen';
    document.body.appendChild(el);
    // No foot « VollEYes · Ouvrir l’appli » under the club screens (product owner, 2026-12-31).
    // The dots under the wall follow the sideways scroll (W07).
    el.addEventListener(
      'scroll',
      function (e) {
        var row = e.target;
        if (!row.classList || !row.classList.contains('tp-row')) return;
        var span = row.scrollWidth - row.clientWidth,
          at = span > 0 ? row.scrollLeft / span : 0,
          dots = el.querySelectorAll('.tp-dots i');
        for (var i = 0; i < dots.length; i++) dots[i].className = (at < 0.34 ? 0 : at < 0.67 ? 1 : 2) === i ? 'on' : '';
      },
      true
    );
    el.addEventListener('click', onClick);
    el.addEventListener('input', function (e) {
      if (!state || !e.target.hasAttribute('data-clubs-search')) return;
      state.query = e.target.value;
      drawList(true);
    });
    return el;
  }
  var LOGO = '<div class="app-bar-logo"><img class="brand-logo" src="images/brand/volleyes.svg" alt="VollEYes"></div>';
  // The frame of the directory is the one of the screens opened from the home (css/app-screen.css, SYS-DESIGN-13): the
  // bar, the title, one large card.
  function frame(content, first) {
    return (
      '<header class="app-bar"><a class="app-back clubs-home" href="index.html">' +
      esc(t('spectator.clubs.home')) +
      '</a>' +
      LOGO +
      '</header>' +
      '<div class="app-head"><div><h2>' +
      esc(t('spectator.clubs.title')) +
      '</h2><p>' +
      esc(t('spectator.clubs.subtitle')) +
      '</p></div>' +
      badge() +
      '</div>' +
      (first || '') +
      '<div class="app-panel">' +
      content +
      '</div>'
    );
  }
  function liveCards(clubs) {
    var cards = [];
    clubs.forEach(function (c) {
      (c.live || []).forEach(function (m) {
        cards.push(
          '<li><button type="button" class="clubs-live" data-clubs-match="' +
            esc(m.matchId) +
            '"><span class="clubs-live-club">' +
            esc(c.name) +
            (c.city ? ' · ' + esc(c.city) : '') +
            '</span><span class="clubs-live-teams">' +
            esc(teams(m.title)) +
            Mark.name(m, t, esc) +
            '</span><span class="clubs-live-score">' +
            score(m.score) +
            ' <i class="clubs-badge">' +
            esc(t('spectator.clubs.live')) +
            '</i></span><span class="clubs-live-sub">' +
            esc(scoreSub(m.score)) +
            '</span>' +
            Mark.note(m, t, esc) +
            '</button></li>'
        );
      });
    });
    return cards;
  }
  function filtered() {
    var q = fold(state.query).trim();
    return (state.clubs || []).filter(function (c) {
      return !q || fold(c.name).indexOf(q) >= 0 || fold(c.city).indexOf(q) >= 0;
    });
  }
  function clubRow(c, sub) {
    return (
      '<li><button type="button" class="clubs-club" data-clubs-club="' +
      esc(c.clubId) +
      '"><span><b>' +
      esc(c.name) +
      '</b><small>' +
      esc(sub) +
      '</small></span><i aria-hidden="true">›</i></button></li>'
    );
  }
  // The pictogram of « MES CLUBS »: the crest of a club with a heart.
  var MINE_ICON =
    '<span class="clubs-mine-icon" aria-hidden="true"><svg viewBox="0 0 24 24" focusable="false">' +
    '<path d="M12 2.8l7.8 2.9v6c0 4.7-3.3 8.3-7.8 9.5-4.5-1.2-7.8-4.8-7.8-9.5v-6z"/>' +
    '<path class="full" d="M12 15.8c-2.6-1.7-4-3.1-4-4.8a2.1 2.1 0 0 1 4-1 2.1 2.1 0 0 1 4 1c0 1.7-1.4 3.1-4 4.8z"/>' +
    '</svg></span>';
  // « MES CLUBS », a large card of its own above the search (product owner, 2027-01-01): signed in, the clubs of the directory with at least one
  // followed team, with the names of these teams. Nothing signed out or without a follow.
  function mineHtml() {
    var subs = {};
    if (!signedIn()) return '';
    (state.mine || []).forEach(function (s) {
      subs[s.clubId] = (s.teams || [])
        .filter(function (x) {
          return x.followed;
        })
        .map(function (x) {
          return x.name;
        });
    });
    var rows = (state.clubs || [])
      .filter(function (c) {
        return subs[c.clubId] && subs[c.clubId].length;
      })
      .map(function (c) {
        return clubRow(c, '🔔 ' + subs[c.clubId].join(' · '));
      });
    return rows.length
      ? '<h3 class="clubs-mine-title">' +
          MINE_ICON +
          esc(t('spectator.clubs.mine')) +
          '</h3><ul class="clubs-list">' +
          rows.join('') +
          '</ul>'
      : '';
  }
  function loadMine() {
    var acc = A(),
      s = state;
    if (!s || !s.client || !acc) return;
    Promise.resolve(acc.ready())
      .then(function () {
        return signedIn() ? acc.client().rpc('my_subscriptions') : { data: [] };
      })
      .then(
        function (r) {
          var box = document.querySelector('#clubsScreen [data-clubs-mine]');
          if (state !== s || !r || r.error) return;
          s.mine = Array.isArray(r.data) ? r.data : [];
          if (!s.page && box) box.innerHTML = mineHtml();
        },
        function () {
          /* without an answer, the section stays as it was */
        }
      );
  }
  // keepSearch: the search field keeps its focus while typing.
  function drawList(keepSearch) {
    var el = screen();
    el.classList.add('clubs-directory');
    if (!state.client) {
      el.innerHTML = frame('<p class="clubs-empty">' + esc(t('spectator.clubs.unavailable')) + '</p>');
      return;
    }
    var clubs = filtered(),
      live = liveCards(clubs),
      body =
        (live.length
          ? '<h3 class="clubs-sub clubs-sub-live">● ' +
            esc(t('spectator.clubs.liveNow')) +
            '</h3><ul class="clubs-lives">' +
            live.join('') +
            '</ul>'
          : '') +
        '<h3 class="clubs-sub">' +
        esc(t('spectator.clubs.all')) +
        (clubs.length ? ' · ' + esc(t('spectator.clubs.count', { n: clubs.length })) : '') +
        '</h3>' +
        (clubs.length
          ? '<ul class="clubs-list">' +
            clubs
              .map(function (c) {
                return clubRow(c, c.city || '');
              })
              .join('') +
            '</ul>'
          : '<p class="clubs-empty">' +
            esc(t(state.clubs === null ? 'spectator.clubs.loading' : 'spectator.clubs.none')) +
            '</p>') +
        '<p class="clubs-empty clubs-help">' +
        esc(t('spectator.clubs.missing')) +
        '</p><p class="clubs-msg" role="status" aria-live="polite">' +
        esc(state.message || '') +
        '</p>';
    if (keepSearch && el.querySelector('[data-clubs-body]')) {
      el.querySelector('[data-clubs-body]').innerHTML = body;
      el.querySelector('[data-clubs-mine]').innerHTML = mineHtml();
      return;
    }
    el.innerHTML = frame(
      '<input type="search" class="clubs-search" data-clubs-search autocomplete="off" placeholder="' +
        esc(t('spectator.clubs.search')) +
        '" aria-label="' +
        esc(t('spectator.clubs.search')) +
        '" value="' +
        esc(state.query) +
        '"><div data-clubs-body>' +
        body +
        '</div>',
      '<div class="app-panel clubs-mine" data-clubs-mine>' + mineHtml() + '</div>'
    );
  }
  // The teams that lead their official standings (a fresh snapshot, the team marked first): their poster gets a strip.
  function leaders(p) {
    var out = {};
    (p.data.teams || []).forEach(function (x) {
      var s = p.standings && p.standings[x.id];
      if (!s || s.stale || !s.rows) return;
      if (
        s.rows.some(function (r) {
          return r.me && r.position === 1;
        })
      )
        out[x.id] = true;
    });
    return out;
  }
  // The matches of a public club are for the accounts that follow it (migration 050, UI-SPECTATOR-30): without the follow
  // the page gives a card with the button, in place of the matches. « team » is a team id, empty for the whole club.
  function lockCard(team) {
    return (
      '<div class="cp-lock" role="status"><b>🔒 ' +
      esc(t(team ? 'spectator.clubs.lockTeam' : 'spectator.clubs.lockClub')) +
      '</b><p>' +
      esc(t('spectator.clubs.lockText')) +
      '</p><button type="button" class="clubs-follow cp-follow-lock"' +
      (team ? ' data-clubs-follow="' + esc(team) + '"' : ' data-clubs-follow-club') +
      '>' +
      esc(t(team ? 'spectator.clubs.follow' : 'clubPage.followClub')) +
      '</button></div>'
    );
  }
  // The club is followed when the whole club is (all_teams, 025) or at least one of its teams (054): the button
  // « 🔔 CLUB SUIVI ✓ » says which, and opens the sheet that changes the teams or stops following.
  function followedTeams(p) {
    return ((p.data && p.data.teams) || []).filter(function (x) {
      return x.followed;
    }).length;
  }
  function followed(p) {
    return signedIn() && (!!p.clubFollowed || followedTeams(p) > 0);
  }
  // The wall of the club page shows the followed teams only (product owner, 2027-01-01): all of them when the whole club
  // is followed; none signed out or without a follow, and then the single poster « Pas d’équipe suivie ».
  function wallData(p, d) {
    var all = d.teams || [],
      mine = !signedIn()
        ? []
        : p.clubFollowed
          ? all
          : all.filter(function (x) {
              return x.followed;
            });
    return Object.assign({}, d, { teams: mine, noFollow: !mine.length });
  }
  function followLabel(p) {
    var n = followedTeams(p);
    if (!followed(p)) return t('clubPage.followClub');
    if (p.clubFollowed) return t('clubPage.followedAll');
    return n === 1 ? t('clubPage.followedOne') : t('clubPage.followedN', { n: n });
  }
  function drawPage() {
    var p = state.page,
      el = screen();
    el.classList.remove('clubs-directory');
    if (!p.data) {
      el.innerHTML =
        '<header class="clubs-head clubs-head-club"><button type="button" class="app-back" data-clubs-back>' +
        esc(t('spectator.clubs.back')) +
        '</button>' +
        LOGO +
        '</header>' +
        '<p class="clubs-empty">' +
        esc(t(p.failed ? 'spectator.clubs.pageGone' : 'spectator.clubs.loading')) +
        '</p>';
      return;
    }
    var d = p.data,
      CP = window.VolleyClubPage,
      team = p.team ? teamOf(d, p.team) : null;
    // The strips of the wall: the standings of every team that has an official page, read once per visit.
    if (!team)
      (d.teams || []).forEach(function (x) {
        if (x.standings && (!p.standings || !(x.id in p.standings))) loadStandings(p, x.id);
      });
    if (team && window.VolleyTeamPage) return drawTeam(p, team);
    var lang = window.VolleyI18n.lang ? window.VolleyI18n.lang() : 'fr',
      liveTeams = (d.teams || []).filter(function (x) {
        return x.live;
      }),
      // Variant B (2026-12-23): the tab « En direct » opens first while a team of the club plays, and goes away after.
      tab = p.tab === 'live' && !liveTeams.length ? 'teams' : p.tab || (liveTeams.length ? 'live' : 'teams'),
      n = (d.teams || []).length;
    // Variant C (P4): the head with the logo, the hall, « ↗ PARTAGER », then the tabs.
    var top =
      '<header class="clubs-head clubs-head-club"><button type="button" class="app-back" data-clubs-back aria-label="' +
      esc(t('spectator.clubs.back')) +
      '">' +
      esc(t('spectator.clubs.back')) +
      '</button><span class="cp-logo" data-cp-logo aria-hidden="true"><i>' +
      esc(CP.initials(d.name)) +
      '</i></span><div class="cp-id"><h1>' +
      esc(d.name) +
      '</h1>' +
      (d.fullName && d.fullName !== d.name ? '<span class="cp-full">' + esc(d.fullName) + '</span>' : '') +
      '<small>' +
      esc(
        [d.city, n === 1 ? t('clubPage.publicTeam') : t('clubPage.publicTeams', { n: n })].filter(Boolean).join(' · ')
      ) +
      '</small></div>' +
      badge() +
      LOGO +
      '</header>' +
      CP.hall(wallData(p, d), Date.now(), t, esc, lang, p.wallAll, leaders(p)) +
      // Not followed yet (matches locked): the card « 🔒 Suivez le club… » with its button, in place of the button alone
      // (product owner, 2026-12-31).
      (d.matchesLocked
        ? lockCard('')
        : '<div class="cp-acts"><button type="button" class="clubs-follow cp-follow-club' +
          (followed(p) ? ' on' : '') +
          '" data-clubs-follow-club aria-pressed="' +
          followed(p) +
          '">' +
          esc(followLabel(p)) +
          // No « ↗ PARTAGER » nor « 🌐 SITE DU CLUB » on the club page (product owner, 2026-12-31).
          '</button></div>') +
      CP.tabs(tab, t, esc, liveTeams.length);
    if (tab === 'live') {
      el.innerHTML = top + '<div class="cp-body">' + clubLiveCards(liveTeams) + '</div>';
      return showLogo(d);
    }
    if (tab === 'up') {
      el.innerHTML = top + '<div class="cp-body">' + (d.matchesLocked ? '' : CP.upcoming(d, t, esc, lang)) + '</div>';
      return showLogo(d);
    }
    if (tab === 'res') {
      el.innerHTML = top + '<div class="cp-body">' + (d.matchesLocked ? '' : CP.results(d, t, esc, lang)) + '</div>';
      return showLogo(d);
    }
    el.innerHTML =
      top +
      '<ul class="clubs-teams">' +
      (d.teams || [])
        .map(function (team) {
          var mine = signedIn() && (p.clubFollowed || team.followed);
          return (
            '<li class="clubs-team"><div class="clubs-team-row"><button type="button" class="clubs-team-open" data-clubs-team="' +
            esc(team.id) +
            '" aria-label="' +
            esc(t('teamPage.open', { team: team.name })) +
            '">' +
            esc(team.name) +
            ' <i aria-hidden="true">›</i></button>' +
            // A bell on each team the signed-in supporter follows, or on all when the whole club is followed (product
            // owner, 2027-01-01).
            (mine
              ? '<span class="clubs-team-followed" role="img" aria-label="' +
                esc(t('clubPage.teamFollowed')) +
                '" title="' +
                esc(t('clubPage.teamFollowed')) +
                '">🔔</span>'
              : '') +
            // No « 🔔 SUIVRE » per team on the club page (product owner, 2026-12-31): the team page has it.
            (d.slug && team.slug && window.VolleyPageShare
              ? '<button type="button" class="clubs-team-share" data-clubs-share-team="' +
                esc(team.id) +
                '" aria-label="' +
                esc(t('pageShare.teamButton', { team: team.name })) +
                '">↗</button>'
              : '') +
            '</div>' +
            (team.live
              ? '<button type="button" class="clubs-live clubs-live-in" data-clubs-match="' +
                esc(team.live.matchId) +
                '"><span class="clubs-live-teams">' +
                esc(teams(team.live.title)) +
                Mark.name(team.live, t, esc) +
                '</span><span class="clubs-live-score">' +
                score(team.live.score) +
                ' <i class="clubs-badge">' +
                esc(t('spectator.clubs.watch')) +
                '</i></span>' +
                Mark.note(team.live, t, esc) +
                '</button>'
              : // A followed team only: the line of its next match (product owner, 2027-01-01: one line for the others,
                // and no « Pas de match prévu », the poster says it).
                mine && team.next
                ? CP.teamNext(team, t, esc, lang)
                : '') +
            '</li>'
          );
        })
        .join('') +
      '</ul>' +
      '<p class="clubs-note">' +
      esc(t('spectator.clubs.otherTeams')) +
      '</p><p class="clubs-msg" role="status" aria-live="polite">' +
      esc(state.message || '') +
      '</p>';
    showLogo(d);
  }
  // The tab « En direct »: one card per match being played, with the teams, the score, the set, « Suivre le match » and,
  // when the server knows a video channel for the match, « 🎥 VIDÉO » (both open the match; the player is there).
  function clubLiveCards(list) {
    return (
      '<ul class="cp-lives">' +
      list
        .map(function (team) {
          var m = team.live;
          return (
            '<li class="cp-livecard" data-cp-live="' +
            esc(m.matchId) +
            '"><div class="cp-lk">' +
            esc(team.name) +
            ' <b>' +
            esc(t('clubPage.liveTab')) +
            '</b></div><div class="cp-lrow"><span class="cp-lt">👥 ' +
            esc(teams(m.title)) +
            Mark.name(m, t, esc, true) +
            '</span><span class="cp-ls">🏐 ' +
            score(m.score) +
            '</span></div><div class="cp-lk">' +
            esc(scoreSub(m.score)) +
            '</div>' +
            Mark.note(m, t, esc) +
            '<div class="cp-lbtn"><button type="button" data-clubs-match="' +
            esc(m.matchId) +
            '">▶ ' +
            esc(t('clubPage.liveWatch')) +
            '</button>' +
            (m.video
              ? '<button type="button" class="cp-lvideo" data-clubs-match="' +
                esc(m.matchId) +
                '">🎥 ' +
                esc(t('clubPage.liveVideo')) +
                '</button>'
              : '') +
            '</div></li>'
          );
        })
        .join('') +
      '</ul>'
    );
  }
  function teamOf(d, id) {
    return (d.teams || []).filter(function (x) {
      return x.id === id || x.slug === id;
    })[0];
  }
  // « Biot U15_vs_Nice_2026-12-18 » → « Nice »: the opponent of a live match, for the poster of the team page.
  function opponent(title) {
    var parts = String(title || '').split('_vs_');
    return parts.length > 1 ? parts[1].replace(/_\d{4}-\d{2}-\d{2}$/, '') : '';
  }
  // The team page (P5 + the wall of P8): the head with « 🔔 SUIVRE », « ↗ PARTAGER », then MUR / CALENDRIER.
  function drawTeam(p, team) {
    var d = p.data,
      TP = window.VolleyTeamPage,
      lang = window.VolleyI18n.lang ? window.VolleyI18n.lang() : 'fr',
      tab = p.teamTab || 'wall',
      v = {
        club: d,
        team: team,
        upcoming: (d.upcoming || []).filter(function (x) {
          return x.teamId === team.id;
        }),
        results: p.results ? p.results[team.id] : null,
        // SYS-OFFICIAL (027): only for a team whose official page is confirmed.
        standings: team.standings ? (p.standings && team.id in p.standings ? p.standings[team.id] : false) : undefined,
        live: team.live
          ? {
              matchId: team.live.matchId,
              opponent: opponent(team.live.title),
              score: team.live.score,
              certified: team.live.certified,
              byIndividual: team.live.byIndividual,
            }
          : null,
      },
      el = screen();
    if (!team.locked && (!p.results || !(team.id in p.results))) loadResults(p, team.id);
    if (team.standings && (!p.standings || !(team.id in p.standings))) loadStandings(p, team.id);
    if (tab === 'rank' && !team.standings) tab = 'wall';
    el.innerHTML =
      '<header class="clubs-head clubs-head-club tp-head"><button type="button" class="app-back" data-clubs-up aria-label="' +
      esc(t('teamPage.back')) +
      '">‹ ' +
      esc(t('teamPage.backShort')) +
      '</button><span class="cp-logo" data-cp-logo aria-hidden="true"><i>' +
      esc(window.VolleyClubPage.initials(d.name)) +
      '</i></span><div class="cp-id"><h1>' +
      esc(team.name) +
      '</h1><small>' +
      esc([d.name, (TP.next(v.upcoming) || {}).competition].filter(Boolean).join(' · ')) +
      '</small></div><button type="button" class="clubs-follow tp-follow' +
      (team.followed ? ' on' : '') +
      '" data-clubs-follow="' +
      esc(team.id) +
      '" aria-pressed="' +
      !!team.followed +
      '"' +
      (team.followed ? ' disabled' : '') +
      '>' +
      esc(t(team.followed ? 'spectator.clubs.followed' : 'spectator.clubs.follow')) +
      '</button>' +
      LOGO +
      '</header>' +
      TP.tabs(tab, t, esc, !!team.standings) +
      (tab === 'rank'
        ? '<div class="cp-body tp-cal">' + TP.standings(v, t, esc, lang) + '</div>'
        : team.locked
          ? '<div class="cp-body">' + lockCard(team.id) + '</div>'
          : tab === 'cal'
            ? '<div class="cp-body tp-cal">' + TP.calendar(v, t, esc, lang) + '</div>'
            : TP.wall(v, Date.now(), t, esc, lang)) +
      (d.slug && team.slug && window.VolleyPageShare
        ? '<div class="cp-acts"><button type="button" class="clubs-share" data-clubs-share-team="' +
          esc(team.id) +
          '">' +
          esc(t('pageShare.button')) +
          '</button></div>'
        : '') +
      '<p class="clubs-msg" role="status" aria-live="polite">' +
      esc(state.message || '') +
      '</p>';
    showLogo(d);
  }
  // The results of the season of one team (021), once per visit of the page.
  function loadResults(p, id) {
    p.results = p.results || {};
    p.results[id] = null;
    ask('team_public_results', { p_team: id }).then(
      function (r) {
        if (!state || state.page !== p) return;
        p.results[id] = r && !r.error && Array.isArray(r.data) ? r.data : [];
        drawPage();
      },
      function () {
        if (!state || state.page !== p) return;
        p.results[id] = [];
        drawPage();
      }
    );
  }
  // The official standings of one team (027), once per visit of the page; null when they cannot be read.
  function loadStandings(p, id) {
    p.standings = p.standings || {};
    p.standings[id] = false;
    Promise.resolve(state.client.rpc('team_public_standings', { p_team: id })).then(
      function (r) {
        if (!state || state.page !== p) return;
        p.standings[id] = r && !r.error && r.data && r.data.rows ? r.data : null;
        drawPage();
      },
      function () {
        if (!state || state.page !== p) return;
        p.standings[id] = null;
        drawPage();
      }
    );
  }
  function openTeam(id) {
    var p = state.page;
    if (!p || !p.data) return;
    p.team = id;
    p.teamTab = 'wall';
    showAddress(p);
    drawPage();
    try {
      window.scrollTo(0, 0);
    } catch (e) {
      /* no scroll */
    }
  }
  function upToClub() {
    var p = state.page;
    if (!p) return;
    p.team = '';
    showAddress(p);
    drawPage();
  }
  // The logo of a listed club, downloaded once per page from the bucket of the club (readable without an account, 023).
  var logos = {};
  function showLogo(d) {
    var path = d.logo,
      slot = document.querySelector('#clubsScreen [data-cp-logo]');
    if (!path || !slot) return;
    var put = function (url) {
      var el = document.querySelector('#clubsScreen [data-cp-logo]');
      if (el && url) el.innerHTML = '<img alt="" src="' + esc(url) + '">';
    };
    if (logos[path]) return put(logos[path]);
    var c = state && state.client;
    if (!c || !c.storage) return;
    Promise.resolve(c.storage.from('club-media').download(path)).then(
      function (r) {
        if (r && r.data && !r.error) {
          logos[path] = URL.createObjectURL(r.data);
          put(logos[path]);
        }
      },
      function () {
        /* no logo: the initials stay */
      }
    );
  }
  function draw() {
    if (!state) return;
    screen().hidden = false;
    if (state.page) drawPage();
    else drawList(false);
  }

  // The server gives the matches of a public team to the accounts that follow it (050): signed in, they are asked with
  // the account; a visitor asks without one.
  function ask(name, args) {
    var acc = A(),
      plain = state.client;
    return Promise.resolve(acc ? acc.ready() : null).then(function () {
      return (signedIn() ? acc.client() : plain).rpc(name, args);
    });
  }
  function loadList() {
    if (!state || !state.client) return Promise.resolve();
    loadMine();
    return ask('club_directory').then(
      function (r) {
        if (!state) return;
        if (r && r.error) state.message = t('spectator.clubs.failed');
        else {
          state.clubs = Array.isArray(r && r.data) ? r.data : [];
          state.message = '';
        }
        if (!state.page) drawList(!!document.querySelector('#clubsScreen [data-clubs-body]'));
      },
      function () {
        if (!state) return;
        state.message = t('spectator.clubs.failed');
        if (!state.page) drawList(true);
      }
    );
  }
  function loadPage() {
    var p = state.page;
    // Signed in, the answer also says which teams are already followed.
    return ask('club_public_page', { p_club: p.id }).then(
      function (r) {
        if (!state || state.page !== p) return;
        if (r && r.error) p.failed = true;
        else {
          p.data = r.data;
          showAddress(p);
          if (signedIn()) loadClubFollowed(p);
        }
        drawPage();
      },
      function () {
        if (!state || state.page !== p) return;
        state.message = t('spectator.clubs.failed');
        drawPage();
      }
    );
  }
  // Signed in: whether the account follows the whole club (P7, 025).
  function loadClubFollowed(p) {
    var acc = A();
    Promise.resolve(acc.client().rpc('club_followed', { p_club: p.id })).then(
      function (r) {
        if (!state || state.page !== p || !r || r.error) return;
        p.clubFollowed = r.data === true;
        if (p.clubFollowed && !p.team) drawPage();
      },
      function () {
        /* the button stays « SUIVRE LE CLUB » */
      }
    );
  }
  function followClub() {
    var N = window.VolleySpectatorNotify,
      d = state.page && state.page.data;
    if (!d || !N || !N.followClub) return;
    N.followClub({
      clubId: d.clubId || state.page.id,
      club: d.name,
      teams: (d.teams || []).map(function (x) {
        return { id: x.id, name: x.name, followed: !!x.followed };
      }),
      followed: followed(state.page),
      all: !!state.page.clubFollowed,
    });
  }
  var ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  // The stable address of the page in the bar: the slug of the club, and of the team asked for, when there is one.
  function showAddress(p) {
    var d = p.data,
      team = p.team
        ? (d.teams || []).filter(function (x) {
            return x.id === p.team || x.slug === p.team;
          })[0]
        : null;
    if (!d.slug) return;
    try {
      history.replaceState(
        history.state,
        '',
        location.pathname + location.search + '#clubs&c=' + d.slug + (team && team.slug ? '&t=' + team.slug : '')
      );
    } catch (e) {
      /* the address stays as it was */
    }
  }
  // A slug is read back first; an unknown address shows the list with a message.
  function openAddress(club, team) {
    if (ID.test(club) && !team) return openClub(club);
    return state.client.rpc('public_address', { p_club: club, p_team: team || null }).then(
      function (r) {
        if (!state || state.page) return;
        if (r && !r.error && r.data && r.data.clubId) return openClub(r.data.clubId, r.data.teamId);
        state.message = t('spectator.clubs.pageGone');
        drawList(false);
      },
      function () {
        if (!state || state.page) return;
        state.message = t('spectator.clubs.failed');
        drawList(false);
      }
    );
  }
  function openClub(id, team) {
    var c = (state.clubs || []).filter(function (x) {
      return x.clubId === id;
    })[0];
    state.page = { id: id, team: team || '', name: c ? c.name : '', data: null, failed: false };
    lastClub = id;
    state.message = '';
    try {
      history.replaceState(history.state, '', location.pathname + location.search + '#clubs&c=' + id);
    } catch (e) {
      /* the address stays on the list */
    }
    drawPage();
    loadPage();
  }
  function backToList() {
    state.page = null;
    lastClub = '';
    state.message = '';
    try {
      history.replaceState(history.state, '', location.pathname + location.search + '#clubs');
    } catch (e) {
      /* the address stays on the club */
    }
    drawList(false);
    loadList();
  }
  function follow(teamId) {
    var N = window.VolleySpectatorNotify,
      d = state.page && state.page.data,
      team = d
        ? (d.teams || []).filter(function (x) {
            return x.id === teamId;
          })[0]
        : null;
    if (!team || !N || !N.followTeam) return;
    N.followTeam({ teamId: team.id, team: team.name, club: d.name, followed: false });
  }
  function onClick(e) {
    var el = e.target.closest && e.target.closest('button');
    if (!el || !state || el.disabled) return;
    if (el.hasAttribute('data-clubs-match')) state.open(el.getAttribute('data-clubs-match'));
    else if (el.hasAttribute('data-clubs-club')) openClub(el.getAttribute('data-clubs-club'));
    else if (el.hasAttribute('data-clubs-back')) backToList();
    else if (el.hasAttribute('data-clubs-follow')) follow(el.getAttribute('data-clubs-follow'));
    else if (el.hasAttribute('data-clubs-follow-club')) followClub();
    else if (el.hasAttribute('data-clubs-team')) openTeam(el.getAttribute('data-clubs-team'));
    else if (el.hasAttribute('data-clubs-poster')) openTeam(el.getAttribute('data-clubs-poster'));
    else if (el.hasAttribute('data-clubs-wall-all')) {
      if (state.page) state.page.wallAll = !state.page.wallAll;
      drawPage();
    } else if (el.hasAttribute('data-clubs-up')) upToClub();
    else if (el.hasAttribute('data-clubs-tab')) {
      var tb = el.getAttribute('data-clubs-tab');
      if (state.page) state.page[tb === 'wall' || tb === 'cal' || tb === 'rank' ? 'teamTab' : 'tab'] = tb;
      drawPage();
    } else if (el.hasAttribute('data-clubs-share')) share('');
    else if (el.hasAttribute('data-clubs-share-team')) share(el.getAttribute('data-clubs-share-team'));
  }
  // « ↗ PARTAGER » (the club) or « ↗ » (a team): the sheet of js/spectator-page-share.js with the stable address.
  function share(teamId) {
    var d = state.page && state.page.data,
      team = d
        ? (d.teams || []).filter(function (x) {
            return x.id === teamId;
          })[0]
        : null;
    if (!d || !d.slug || (teamId && !(team && team.slug))) return;
    var url = location.href.split('#')[0] + '#clubs&c=' + d.slug + (team ? '&t=' + team.slug : '');
    window.VolleyPageShare.open({
      url: url,
      title: team ? t('pageShare.team') : t('pageShare.club'),
      sub: team ? team.name + ' · ' + d.name : d.name + (d.city ? ' · ' + d.city : ''),
      name: team ? d.name + ' · ' + team.name : d.name,
    });
  }
  // Signed in or out meanwhile: the chip and the page follow.
  if (window.VolleyAccount && window.VolleyAccount.onChange)
    window.VolleyAccount.onChange(function () {
      if (!state || !state.client || screen().hidden) return;
      if (state.page) loadPage();
      else {
        drawList(!!document.querySelector('#clubsScreen [data-clubs-body]'));
        loadList();
      }
    });
  // The club followed (P7, 054): the whole club or the teams chosen in the sheet; the page is read again for its matches.
  window.addEventListener('volley:club-followed', function (e) {
    var p = state && state.page,
      d = p && p.data,
      x = (e && e.detail) || {};
    if (!d) return;
    p.clubFollowed = !!x.all;
    (d.teams || []).forEach(function (team) {
      team.followed = !!x.all || (x.teams || []).indexOf(team.id) >= 0;
    });
    drawPage();
    loadPage();
  });
  // « NE PLUS SUIVRE LE CLUB »: no team followed, the matches locked again.
  window.addEventListener('volley:club-left', function () {
    var p = state && state.page,
      d = p && p.data;
    if (!d) return;
    p.clubFollowed = false;
    (d.teams || []).forEach(function (team) {
      team.followed = false;
    });
    drawPage();
    loadPage();
  });
  // A team followed from the page (js/spectator-notify.js), at once or after signing in.
  window.addEventListener('volley:team-followed', function (e) {
    var d = state && state.page && state.page.data,
      id = e.detail && e.detail.teamId;
    if (!d) return;
    (d.teams || []).forEach(function (x) {
      if (x.id === id) x.followed = true;
    });
    drawPage();
  });

  function start(opts) {
    stop();
    state = {
      client: opts.client || null,
      open: opts.open || function () {},
      clubs: null,
      mine: null,
      page: null,
      query: '',
      message: '',
      timer: null,
    };
    draw();
    if (!state.client) return;
    var first = loadList(),
      club = opts.club || lastClub,
      team = opts.club ? opts.team || '' : '';
    if (club)
      first.then(function () {
        if (state && !state.page) openAddress(club, team);
      });
    state.timer = setInterval(function () {
      if (document.hidden || !state) return;
      if (state.page) loadPage();
      else loadList();
    }, REFRESH_MS);
  }
  function stop() {
    if (state && state.timer) clearInterval(state.timer);
  }
  function hide() {
    stop();
    var el = document.getElementById('clubsScreen');
    if (el) el.hidden = true;
  }
  window.VolleySpectatorClubs = { start: start, hide: hide };
})();
