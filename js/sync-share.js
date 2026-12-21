/* Share a synchronized match by link (slice A3a, SYS-SHARE-08, -11). The sheet creates a link (valid one month), shows
 * it ONCE (the server keeps only its hash), lists the links still working and revokes one on request.
 * The link opens the Spectator View without an account: « spectator.html#share=TOKEN&p=PROJECT&k=PUBLISHABLE_KEY ».
 * Spec: docs/specs/SYS-SHARE.md, UI-LIBRARY. */
(function () {
  'use strict';
  var t = window.VolleyI18n.t,
    esc = window.VolleyDom.esc;
  var current = null; // { matchId, title, links, created, confirm, message, busy }

  function lib() {
    return window.VolleySyncLibrary;
  }
  // The token stays after the « # » (never sent to a web server); the project and the PUBLIC key let a device without
  // configuration reach the server.
  var FNS = {
    MATCH: {
      create: 'createLink',
      list: 'listLinks',
      title: 'share.title',
      once: 'share.once',
      make: 'share.create',
      ask: 'share.confirmRevoke',
    },
    CLUB: {
      create: 'createClubLink',
      list: 'listClubLinks',
      title: 'share.clubTitle',
      once: 'share.onceClub',
      make: 'share.createClub',
      ask: 'share.confirmRevokeClub',
    },
    SUBSCRIBE: {
      create: 'createSubscriptionLink',
      list: 'listSubscriptionLinks',
      title: 'supporters.title',
      once: 'supporters.once',
      make: 'supporters.create',
      ask: 'supporters.confirmRevoke',
    },
  };
  function buildLink(token, location, cfg, kind) {
    var base =
        String(location)
          .split('#')[0]
          .replace(/[^/]*$/, '') + (kind === 'SUBSCRIBE' ? 'index.html' : 'spectator.html'),
      m = /^https:\/\/([a-z0-9]+)\.supabase\.co\/?$/.exec((cfg && cfg.url) || '');
    return (
      base +
      (kind === 'CLUB' ? '#club=' : kind === 'SUBSCRIBE' ? '#subscribe=' : '#share=') +
      token +
      (m && cfg.key ? '&p=' + m[1] + '&k=' + cfg.key : '')
    );
  }
  function dateText(iso) {
    var d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleDateString(window.VolleyI18n.lang ? window.VolleyI18n.lang() : undefined);
  }
  function dialog() {
    var d = document.getElementById('matchShareDialog');
    if (d) return d;
    d = document.createElement('dialog');
    d.id = 'matchShareDialog';
    d.className = 'match-hub-dialog library-info-sheet';
    d.setAttribute('aria-labelledby', 'matchShareTitle');
    document.body.appendChild(d);
    d.addEventListener('click', onClick);
    d.addEventListener('input', onInput);
    d.addEventListener('change', onInput);
    return d;
  }
  function html() {
    var c = current,
      h =
        '<div class="mh-dialog-inner"><div class="library-info-handle" aria-hidden="true"></div><h2 id="matchShareTitle">' +
        esc(t(FNS[c.kind].title)) +
        '</h2><p class="share-match">' +
        esc(c.title) +
        '</p>';
    if (c.kind === 'SUBSCRIBE') h += directoryHtml(c) + sourcesHtml(c) + teamsHtml(c);
    if (c.created) {
      h +=
        '<div class="share-link" data-share-link>' +
        esc(c.created.url) +
        '</div><p class="share-warn">' +
        esc(t(FNS[c.kind].once, { date: dateText(c.created.expiresAt) })) +
        '</p><div class="share-actions"><button type="button" class="mh-primary" data-share-copy>' +
        esc(t('share.copy')) +
        '</button>' +
        (navigator.share ? '<button type="button" data-share-send>' + esc(t('share.send')) + '</button>' : '') +
        '</div>' +
        (c.kind === 'SUBSCRIBE' && window.VolleyInviteKit
          ? '<button type="button" class="mh-primary share-kit" data-share-kit>' + esc(t('kit.open')) + '</button>'
          : '');
    } else {
      h +=
        '<div class="share-actions"><button type="button" class="mh-primary" data-share-create' +
        (c.busy ? ' disabled' : '') +
        '>' +
        esc(t(FNS[c.kind].make)) +
        '</button></div>';
    }
    h += '<p class="share-msg" role="status" aria-live="polite">' + esc(c.message || '') + '</p>';
    if (c.kind === 'MATCH') h += videoHtml(c);
    h +=
      '<h3 class="share-sub">' +
      esc(t('share.active', { n: c.links ? c.links.length : 0 })) +
      '</h3><ul class="share-list" data-share-list>';
    (c.links || []).forEach(function (l) {
      h +=
        '<li><span>' +
        esc(
          l.expiresAt
            ? t('share.created', { created: dateText(l.createdAt), expires: dateText(l.expiresAt) })
            : t('share.createdNoExpiry', { created: dateText(l.createdAt) })
        ) +
        '</span>';
      if (c.confirm === l.id)
        h +=
          '<span class="share-confirm">' +
          esc(t(FNS[c.kind].ask)) +
          ' <button type="button" data-share-revoke-yes="' +
          esc(l.id) +
          '">' +
          esc(t('share.revoke')) +
          '</button> <button type="button" data-share-revoke-no>' +
          esc(t('common.cancel')) +
          '</button></span>';
      else
        h +=
          '<button type="button" class="share-revoke" data-share-revoke="' +
          esc(l.id) +
          '">' +
          esc(t('share.revoke')) +
          '</button>';
      h += '</li>';
    });
    h +=
      '</ul><div class="mh-dialog-actions"><button type="button" class="mh-primary" data-share-close>' +
      esc(t('common.close')) +
      '</button></div></div>';
    return h;
  }
  // The name of the club for the kit, from the clubs of the account kept on the device (none: the kit goes without).
  function clubName(id) {
    var A = window.VolleyAccount,
      club = (A && A.cachedClubs ? A.cachedClubs() : []).filter(function (k) {
        return k.id === id;
      })[0];
    return (club && club.name) || '';
  }
  // Where the subscribers come from (slice S3): a number per channel, never who.
  function sourcesHtml(c) {
    if (!c.sources) return '';
    var max = Math.max.apply(
      null,
      [1].concat(
        c.sources.sources.map(function (x) {
          return x.n;
        })
      )
    );
    return (
      '<h3 class="share-sub">' +
      esc(t('supporters.sources', { n: c.sources.total })) +
      '</h3><ul class="share-list share-sources" data-source-list>' +
      c.sources.sources
        .map(function (x) {
          return (
            '<li data-source="' +
            esc(x.source) +
            '"><span>' +
            esc(t('supporters.source.' + x.source)) +
            '</span><span class="share-source-n"><b>' +
            esc(String(x.n)) +
            '</b><i class="share-source-bar" style="width:' +
            Math.round((x.n / max) * 80) +
            'px"></i></span></li>'
          );
        })
        .join('') +
      '</ul>'
    );
  }
  // The teams of the club, each with three levels (mock-up 4A, slice S4): not followable, by link, public; the number of
  // followers (never who they are).
  var LEVELS = ['NONE', 'LINK', 'PUBLIC'];
  function levelOf(team) {
    return team.public ? 'PUBLIC' : team.followable ? 'LINK' : 'NONE';
  }
  function teamsHtml(c) {
    var h =
      '<h3 class="share-sub">' + esc(t('supporters.teams')) + '</h3><ul class="share-list share-teams" data-team-list>';
    if (!(c.teams || []).length) h += '<li class="share-none">' + esc(t('supporters.noTeam')) + '</li>';
    (c.teams || []).forEach(function (team) {
      var level = levelOf(team);
      h +=
        '<li data-team="' +
        esc(team.id) +
        '"><span><b>' +
        esc(team.name) +
        '</b> <small>' +
        esc(team.followable ? t('supporters.followers', { n: team.followers }) : t('supporters.notFollowable')) +
        '</small></span><span class="share-levels" role="radiogroup" aria-label="' +
        esc(team.name) +
        '">' +
        LEVELS.map(function (l) {
          return (
            '<button type="button" role="radio" class="share-level' +
            (l === level ? ' on' : '') +
            '" aria-checked="' +
            (l === level) +
            '" data-team-level="' +
            esc(team.id) +
            '" data-level="' +
            l +
            '">' +
            esc(t('supporters.level.' + l)) +
            '</button>'
          );
        }).join('') +
        '</span></li>';
    });
    return h + '</ul>';
  }
  // The directory « Clubs » (slice S4): the club appears only when its admin turns it on, with a city; never a personal club.
  function directoryHtml(c) {
    var d = c.directory;
    if (!d) return '';
    return (
      '<h3 class="share-sub">' +
      esc(t('supporters.directory')) +
      '</h3><div class="share-directory" data-directory>' +
      (d.personal
        ? '<p class="share-none">' + esc(t('supporters.directoryPersonal')) + '</p>'
        : '<label class="share-dir-row"><span>' +
          esc(t('supporters.directoryListed')) +
          '</span><button type="button" class="share-switch' +
          (d.listed ? ' on' : '') +
          '" role="switch" aria-checked="' +
          (d.listed ? 'true' : 'false') +
          '" aria-label="' +
          esc(t('supporters.directoryListed')) +
          '" data-dir-listed></button></label><input type="text" class="share-dir-city" data-dir-city maxlength="80" autocomplete="address-level2" placeholder="' +
          esc(t('supporters.directoryCity')) +
          '" aria-label="' +
          esc(t('supporters.directoryCity')) +
          '" value="' +
          esc(d.cityInput != null ? d.cityInput : d.city) +
          '">') +
      '</div>'
    );
  }
  // ------------------------------------------------ Twitch video of the match (short version of UI-SPECTATOR-VIDEO)
  // The channel is stored in the match object (match.video) of the match recorded on this device: it travels to the
  // spectators with the next MATCH_UPDATED (js/sync-capture.js), so it can be set or changed at any time, even during
  // the match. Another device cannot change it. Since migration 009 the channel is also written on the server
  // (set_match_video), where a trusted spectator may change it too: the last change wins (UI-SPECTATOR-VIDEO-19).
  function recordedMatch(matchId) {
    var VC = window.VolleyCapture,
      m = VC && VC.match;
    if (m && m.capture && m.capture.serverMatchId === matchId) return m;
    m = window.VolleyDomain.readStored(window.VolleyDomain.STORAGE.captureMatch, null);
    return m && m.capture && m.capture.serverMatchId === matchId ? m : null;
  }
  function videoHtml(c) {
    var m = recordedMatch(c.matchId),
      saved = (m && m.video && m.video.channel) || '',
      h =
        '<section class="share-video" aria-labelledby="shareVideoTitle"><h3 class="share-sub" id="shareVideoTitle">' +
        esc(t('share.video.title')) +
        '</h3>';
    if (!m) return h + '<p class="share-video-note">' + esc(t('share.video.otherDevice')) + '</p></section>';
    if (c.videoInput == null) c.videoInput = saved;
    return (
      h +
      '<p class="share-video-note">' +
      esc(t('share.video.intro')) +
      '</p><label class="share-video-field"><span>' +
      esc(t('share.video.field')) +
      '</span><input type="text" inputmode="url" autocapitalize="off" autocomplete="off" spellcheck="false" data-share-video-input placeholder="' +
      esc(t('share.video.placeholder')) +
      '" value="' +
      esc(c.videoInput) +
      '"></label><label class="share-video-consent"><input type="checkbox" data-share-video-consent' +
      (c.videoConsent || saved ? ' checked' : '') +
      '><span>' +
      esc(t('share.video.consent')) +
      '</span></label><div class="share-actions"><button type="button" class="mh-primary" data-share-video-save>' +
      esc(t('share.video.save')) +
      '</button>' +
      (saved ? '<button type="button" data-share-video-remove>' + esc(t('share.video.remove')) + '</button>' : '') +
      '</div><p class="share-video-msg" role="status" aria-live="polite">' +
      esc(c.videoMessage || '') +
      '</p></section>'
    );
  }
  function storeVideo(video) {
    var m = recordedMatch(current.matchId);
    if (!m) return false;
    if (video) m.video = video;
    else delete m.video;
    // m is the live object of the capture when the capture holds this match, so its next saves keep the video.
    localStorage.setItem(window.VolleyDomain.STORAGE.captureMatch, JSON.stringify(m));
    if (window.VolleySyncCapture && window.VolleySyncCapture.reconcileNow) window.VolleySyncCapture.reconcileNow();
    sendVideo(video);
    return true;
  }
  // The same change on the server. A failure (offline) is said; the match object still carries the channel.
  function sendVideo(video) {
    var A = window.VolleyAccount,
      c = current;
    if (!A || !A.signedIn || !A.signedIn() || !c) return;
    Promise.resolve(
      A.client().rpc('set_match_video', {
        p_match_id: c.matchId,
        p_channel: video ? video.channel : '',
        p_consent: !!video,
        p_consent_version: window.VolleyVideo.CONSENT_VERSION, // migration 016
      })
    ).then(
      function (r) {
        if (r && r.error) failedVideo(c);
      },
      function () {
        failedVideo(c);
      }
    );
  }
  function failedVideo(c) {
    if (current !== c) return;
    current.videoMessage = t('share.video.serverFailed');
    draw();
  }
  function saveVideo() {
    var V = window.VolleyVideo,
      channel = V ? V.normalizeChannel(current.videoInput) : '';
    if (!channel) current.videoMessage = t('share.video.invalid');
    else if (!current.videoConsent && !(recordedMatch(current.matchId) || {}).video)
      current.videoMessage = t('share.video.needConsent');
    else {
      storeVideo({
        provider: 'TWITCH',
        channel: channel,
        consentConfirmedAt: new Date().toISOString(),
        consentTextVersion: window.VolleyVideo.CONSENT_VERSION,
      });
      current.videoInput = channel;
      current.videoMessage = t('share.video.saved');
    }
    draw();
  }
  function removeVideo() {
    storeVideo(null);
    current.videoInput = '';
    current.videoConsent = false;
    current.videoMessage = t('share.video.removed');
    draw();
  }
  function onInput(e) {
    if (!current || !e.target) return;
    if (e.target.hasAttribute('data-dir-city') && current.directory) {
      current.directory.cityInput = e.target.value;
      // A city changed while listed is saved when the field is left (« change »).
      if (e.type === 'change' && current.directory.listed) saveDirectory(true);
      return;
    }
    if (e.target.hasAttribute('data-share-video-input')) current.videoInput = e.target.value;
    if (e.target.hasAttribute('data-share-video-consent')) current.videoConsent = e.target.checked;
  }

  function draw() {
    if (current) dialog().innerHTML = html();
  }
  function reload() {
    var kind = current.kind,
      library = lib(),
      links = library[FNS[kind].list](current.matchId).then(function (r) {
        if (!current) return;
        if (r.ok) current.links = r.links;
        else current.message = t('share.error', { reason: r.error });
        draw();
      });
    if (kind !== 'SUBSCRIBE') return links;
    return Promise.all([
      links,
      lib()
        .directorySettings(current.matchId)
        .then(function (r) {
          if (!current || !r.ok) return; // an older server: no directory, the rest of the sheet works
          current.directory = { listed: r.listed, city: r.city, personal: r.personal, cityInput: null };
          draw();
        }),
      lib()
        .subscriptionSources(current.matchId)
        .then(function (r) {
          if (!current || !r.ok) return; // an older server: no counts, the rest of the sheet works
          current.sources = { total: r.total, sources: r.sources };
          draw();
        }),
      lib()
        .teamCounts(current.matchId)
        .then(function (r) {
          if (!current) return;
          if (r.ok) current.teams = r.teams;
          else current.message = t('share.error', { reason: r.error });
          draw();
        }),
    ]);
  }
  function create() {
    if (current.busy) return;
    current.busy = true;
    current.message = '';
    draw();
    var kind = current.kind;
    var library = lib();
    library[FNS[kind].create](current.matchId).then(function (r) {
      if (!current) return;
      current.busy = false;
      if (!r.ok) {
        current.message = t('share.error', { reason: r.error });
        return draw();
      }
      var expires = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
      current.created = {
        url: buildLink(r.token, window.location.href, window.VolleySyncConfig, kind),
        expiresAt: kind === 'MATCH' ? expires : null,
      };
      draw();
      return reload();
    });
  }
  function setLevel(id, level) {
    lib()
      .setTeamVisibility(id, level)
      .then(function (r) {
        if (!current) return;
        if (!r.ok) {
          current.message = t('share.error', { reason: r.error });
          return draw();
        }
        current.message = '';
        return reload();
      });
  }
  function saveDirectory(listed) {
    var d = current.directory,
      city = d.cityInput != null ? d.cityInput : d.city;
    if (listed && !String(city || '').trim()) {
      current.message = t('supporters.directoryCityNeeded');
      return draw();
    }
    lib()
      .setDirectory(current.matchId, listed, city)
      .then(function (r) {
        if (!current) return;
        if (!r.ok) {
          current.message = /CITY_NEEDED/.test(r.error)
            ? t('supporters.directoryCityNeeded')
            : t('share.error', { reason: r.error });
          return draw();
        }
        d.listed = !!listed;
        d.city = String(city || '').trim();
        d.cityInput = null;
        current.message = t(listed ? 'supporters.directoryOn' : 'supporters.directoryOff');
        draw();
      });
  }
  function copy() {
    var url = current.created.url,
      done = function () {
        current.message = t('share.copied');
        draw();
      };
    if (navigator.clipboard && navigator.clipboard.writeText)
      navigator.clipboard.writeText(url).then(done, function () {
        selectLink();
      });
    else selectLink();
  }
  // No clipboard (insecure context, old browser): the link is selected so that the user copies it by hand.
  function selectLink() {
    var el = document.querySelector('#matchShareDialog [data-share-link]');
    if (!el || !window.getSelection) return;
    var range = document.createRange();
    range.selectNodeContents(el);
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
    current.message = t('share.copyByHand');
    var msg = document.querySelector('#matchShareDialog .share-msg');
    if (msg) msg.textContent = current.message;
  }
  function revoke(id) {
    lib()
      .revokeLink(id)
      .then(function (r) {
        if (!current) return;
        current.confirm = null;
        current.message = r.ok ? t('share.revoked') : t('share.error', { reason: r.error });
        draw();
        return reload();
      });
  }
  function onClick(e) {
    var el = e.target.closest && e.target.closest('button');
    if (!el || !current || el.disabled) return;
    if (el.hasAttribute('data-share-create')) create();
    else if (el.hasAttribute('data-share-video-save')) saveVideo();
    else if (el.hasAttribute('data-share-video-remove')) removeVideo();
    else if (el.hasAttribute('data-team-level'))
      setLevel(el.getAttribute('data-team-level'), el.getAttribute('data-level'));
    else if (el.hasAttribute('data-dir-listed')) saveDirectory(!current.directory.listed);
    else if (el.hasAttribute('data-share-copy')) copy();
    else if (el.hasAttribute('data-share-kit'))
      window.VolleyInviteKit.open({ url: current.created.url, club: clubName(current.matchId), intro: t('kit.intro') });
    else if (el.hasAttribute('data-share-send'))
      navigator.share({ title: current.title, url: current.created.url }).catch(function () {
        /* cancelled by the user */
      });
    else if (el.hasAttribute('data-share-revoke')) {
      current.confirm = el.getAttribute('data-share-revoke');
      draw();
    } else if (el.hasAttribute('data-share-revoke-no')) {
      current.confirm = null;
      draw();
    } else if (el.hasAttribute('data-share-revoke-yes')) revoke(el.getAttribute('data-share-revoke-yes'));
    else if (el.hasAttribute('data-share-close')) {
      var d = dialog();
      current = null; // the link shown once is forgotten with the sheet
      d.innerHTML = '';
      if (d.close) d.close();
      else d.removeAttribute('open');
    }
  }
  // matchId: id of the match on the server; title: its name.
  function open(matchId, title, kind) {
    if (!lib()) return;
    current = {
      kind: FNS[kind] ? kind : 'MATCH',
      teams: [],
      matchId: matchId,
      title: title || '',
      links: [],
      created: null,
      confirm: null,
      message: '',
      busy: false,
      videoInput: null,
      videoConsent: false,
      videoMessage: '',
    };
    var d = dialog();
    draw();
    if (typeof d.showModal === 'function') {
      if (!d.open) d.showModal();
    } else d.setAttribute('open', '');
    d.addEventListener(
      'close',
      function () {
        current = null;
      },
      { once: true }
    );
    reload();
  }
  // The club link: id = the club (slice A3c).
  function openClub(clubId, title) {
    open(clubId, title, 'CLUB');
  }
  // The supporters of the club: followable teams and the subscription link (slice D1).
  function openSupporters(clubId, title) {
    open(clubId, title, 'SUBSCRIBE');
  }
  window.VolleyShare = { open: open, openClub: openClub, openSupporters: openSupporters, buildLink: buildLink };
})();
