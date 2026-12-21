/* My matches on the server (slice A2): the list, and the document of one match, rebuilt from its events. The database
 * rules decide what is visible (SYS-SERVER-17): an account sees the matches of its own clubs and nothing else.
 * Spec: docs/specs/SYS-SHARE.md, UI-LIBRARY. */
(function (root, factory) {
  var api = factory(root.VolleyAccount, root.VolleySyncDocument);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VolleySyncLibrary = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Account, Doc) {
  'use strict';
  if (!Doc && typeof require === 'function') Doc = require('./sync-document.js');
  var G = typeof globalThis !== 'undefined' ? globalThis : this;
  var PAGE = 1000;

  function client() {
    return Account && Account.signedIn() ? Account.client() : null;
  }

  // Resolves { ok, matches: [{ id, title, status, lastSequence, createdAt }] } or { ok: false, error }.
  // With a club id, only the matches of that club (the active club, SYS-SHARE-24).
  function list(clubId) {
    var c = client();
    if (!c) return Promise.resolve({ ok: false, error: 'SIGNED_OUT' });
    var q = c.from('matches').select('id, title, status, last_sequence, created_at');
    if (clubId) q = q.eq('club_id', clubId);
    return Promise.resolve(q.order('created_at', { ascending: false })).then(
      function (r) {
        if (r.error) return { ok: false, error: r.error.message };
        return {
          ok: true,
          matches: (r.data || []).map(function (m) {
            return {
              id: m.id,
              title: m.title || '',
              status: m.status,
              lastSequence: m.last_sequence,
              createdAt: m.created_at,
            };
          }),
        };
      },
      function (e) {
        return { ok: false, error: (e && e.message) || 'NETWORK' };
      }
    );
  }

  // Reads all the events of a match, page by page, then builds the document.
  function fetchDocument(matchId) {
    var c = client();
    if (!c) return Promise.resolve({ ok: false, error: 'SIGNED_OUT' });
    var rows = [];
    function page(from) {
      return Promise.resolve(
        c
          .from('match_events')
          .select('server_sequence, event_type, payload')
          .eq('match_id', matchId)
          .order('server_sequence', { ascending: true })
          .range(from, from + PAGE - 1)
      ).then(function (r) {
        if (r.error) return Promise.reject(r.error);
        rows = rows.concat(r.data || []);
        return (r.data || []).length === PAGE ? page(from + PAGE) : null;
      });
    }
    return page(0).then(
      function () {
        var doc = Doc.build(rows, new Date().toISOString());
        return doc
          ? {
              ok: true,
              document: doc,
              events: rows.length,
              lastSequence: rows.length ? rows[rows.length - 1].server_sequence : 0,
            }
          : { ok: false, error: 'NO_MATCH_DEFINITION' };
      },
      function (e) {
        return { ok: false, error: (e && e.message) || 'NETWORK' };
      }
    );
  }

  // SYS-SHARE-13: sends the file of a match to the club as a new synchronized match. The id of the server match comes
  // from the account and the id of the local match, the id of every event from the file: sending the same file again
  // adds nothing. Resolves { ok, matchId, events } or { ok: false, error }.
  function serverIdFor(userId, localId) {
    var data = new TextEncoder().encode('volley-horizon-import:' + userId + ':' + localId);
    return G.crypto.subtle.digest('SHA-256', data).then(function (buf) {
      var h = Array.prototype.map
        .call(new Uint8Array(buf), function (b) {
          return (b < 16 ? '0' : '') + b.toString(16);
        })
        .join('');
      return [h.slice(0, 8), h.slice(8, 12), '5' + h.slice(13, 16), '8' + h.slice(17, 20), h.slice(20, 32)].join('-');
    });
  }
  function uploadDocument(doc, clubId) {
    var c = client(),
      Sync = G.VolleySync,
      Cl = G.VolleySyncClient;
    if (!c) return Promise.resolve({ ok: false, error: 'SIGNED_OUT' });
    if (!doc || !doc.match || !doc.match.id) return Promise.resolve({ ok: false, error: 'NO_MATCH_DEFINITION' });
    if (!clubId || !Sync || !Cl) return Promise.resolve({ ok: false, error: 'NO_CLUB' });
    return serverIdFor(Account.userId(), doc.match.id).then(function (serverMatchId) {
      var clientId = 'import-' + serverMatchId,
        drafts = Doc.importDrafts(doc, { serverMatchId: serverMatchId, clubId: clubId, clientId: clientId }),
        outbox = Sync.create(serverMatchId, clientId),
        title = (doc.match.name || '').slice(0, 120),
        team = doc.match.team && doc.match.team.name,
        now = Date.now(),
        sender = Cl.create({
          rpc: function (name, args) {
            return c.rpc(name, args);
          },
          outbox: outbox,
          newId: function () {
            return G.crypto.randomUUID();
          },
          now: Date.now,
          prepare: function () {
            return sender.createMatch(clubId, title);
          },
        });
      drafts.forEach(function (d) {
        Sync.enqueue(outbox, d, null, now);
      });
      return sender.run().then(function () {
        sender.stop();
        // Acknowledged events leave the outbox: what is still there did not arrive.
        var left = outbox.items;
        if (left.length) {
          var why = left[0].lastError;
          return { ok: false, error: (why && (why.code || why.message || why)) || outbox.state || 'INCOMPLETE' };
        }
        // Best effort, as the capture does: the team name lets the club make the team followable.
        var registering = team
          ? Promise.resolve(c.rpc('register_match_team', { p_match_id: serverMatchId, p_name: team })).catch(
              function () {}
            )
          : Promise.resolve();
        return registering.then(function () {
          return { ok: true, matchId: serverMatchId, events: drafts.length };
        });
      });
    });
  }

  // One small read: where the match stands on the server (the last sequence and the status), to know whether the copy
  // of a device is behind (SYS-SHARE-02).
  function matchState(matchId) {
    var c = client();
    if (!c) return Promise.resolve({ ok: false, error: 'SIGNED_OUT' });
    return Promise.resolve(c.from('matches').select('id, last_sequence, status').eq('id', matchId)).then(
      function (r) {
        var row =
          r && !r.error
            ? (r.data || []).filter(function (m) {
                return m.id === matchId;
              })[0]
            : null;
        return row
          ? { ok: true, lastSequence: row.last_sequence, status: row.status }
          : { ok: false, error: 'NOT_FOUND' };
      },
      function (e) {
        return { ok: false, error: (e && e.message) || 'NETWORK' };
      }
    );
  }

  // ---- share links of a match (slice A3a). The token is returned once; the server keeps only its hash. ----
  function failure(e) {
    return { ok: false, error: (e && e.message) || 'NETWORK' };
  }
  // Resolves { ok, token }.
  function createLink(matchId) {
    var c = client();
    if (!c) return Promise.resolve({ ok: false, error: 'SIGNED_OUT' });
    return Promise.resolve(c.rpc('create_share_link', { p_match_id: matchId })).then(function (r) {
      return r && r.error ? { ok: false, error: r.error.message } : { ok: true, token: r.data };
    }, failure);
  }
  // Resolves { ok, links: [{ id, createdAt, expiresAt }] } : the links still working (not revoked, not expired).
  function listLinks(matchId, nowMs) {
    var c = client();
    if (!c) return Promise.resolve({ ok: false, error: 'SIGNED_OUT' });
    return Promise.resolve(
      c
        .from('share_links')
        .select('id, created_at, expires_at, revoked_at')
        .eq('match_id', matchId)
        .eq('scope', 'MATCH')
        .order('created_at', { ascending: false })
    ).then(function (r) {
      if (r.error) return { ok: false, error: r.error.message };
      var now = nowMs === undefined ? Date.now() : nowMs;
      return {
        ok: true,
        links: (r.data || [])
          .filter(function (l) {
            return !l.revoked_at && (!l.expires_at || Date.parse(l.expires_at) > now);
          })
          .map(function (l) {
            return { id: l.id, createdAt: l.created_at, expiresAt: l.expires_at };
          }),
      };
    }, failure);
  }
  // The club link (slice A3c): one link lists the live matches of the club; no expiry, revoked and replaced.
  function createClubLink(clubId) {
    var c = client();
    if (!c) return Promise.resolve({ ok: false, error: 'SIGNED_OUT' });
    return Promise.resolve(c.rpc('create_club_link', { p_club: clubId })).then(function (r) {
      return r && r.error ? { ok: false, error: r.error.message } : { ok: true, token: r.data };
    }, failure);
  }
  function listClubLinks(clubId, nowMs, scope) {
    var c = client();
    if (!c) return Promise.resolve({ ok: false, error: 'SIGNED_OUT' });
    return Promise.resolve(
      c
        .from('share_links')
        .select('id, created_at, expires_at, revoked_at')
        .eq('club_id', clubId)
        .eq('scope', scope || 'CLUB_LIVE')
        .order('created_at', { ascending: false })
    ).then(function (r) {
      if (r.error) return { ok: false, error: r.error.message };
      var now = nowMs === undefined ? Date.now() : nowMs;
      return {
        ok: true,
        links: (r.data || [])
          .filter(function (l) {
            return !l.revoked_at && (!l.expires_at || Date.parse(l.expires_at) > now);
          })
          .map(function (l) {
            return { id: l.id, createdAt: l.created_at, expiresAt: l.expires_at };
          }),
      };
    }, failure);
  }
  // ---- supporters (slice D1). Every call resolves { ok, ... } or { ok: false, error }. ----
  function rpcOf(name, args, pick, anon) {
    // anon: the function is open to a visitor with no session (the landing page of a subscription link).
    var c = anon ? Account && Account.client() : client();
    if (!c || typeof c.rpc !== 'function') return Promise.resolve({ ok: false, error: 'SIGNED_OUT' });
    return Promise.resolve(c.rpc(name, args || {})).then(function (r) {
      if (r && r.error) return { ok: false, error: r.error.message };
      return pick ? pick(r.data) : { ok: true };
    }, failure);
  }
  // Club side: the teams of the club with their followers, the « followable » switch, the subscription link.
  function teamCounts(clubId) {
    return rpcOf('team_follow_counts', { p_club: clubId }, function (d) {
      return { ok: true, teams: Array.isArray(d) ? d : [] };
    });
  }
  function setTeamFollowable(teamId, followable) {
    return rpcOf('set_team_followable', { p_team: teamId, p_followable: !!followable });
  }
  function createSubscriptionLink(clubId) {
    return rpcOf('create_subscription_link', { p_club: clubId }, function (d) {
      return { ok: true, token: d };
    });
  }
  function listSubscriptionLinks(clubId, nowMs) {
    return listClubLinks(clubId, nowMs, 'CLUB_SUBSCRIBE');
  }
  // Slice S3: the number of subscribers per channel (never who), and the invitation link of a supporter (one month).
  function subscriptionSources(clubId) {
    return rpcOf('subscription_sources', { p_club: clubId }, function (d) {
      return { ok: true, total: (d && d.total) || 0, sources: (d && d.sources) || [] };
    });
  }
  // Slices S4 and S5: the level of a team (NONE, LINK, PUBLIC), the directory settings of the club, the choices of a
  // follower (start, final result).
  function setTeamVisibility(teamId, level) {
    return rpcOf('set_team_visibility', { p_team: teamId, p_level: level });
  }
  function directorySettings(clubId) {
    return rpcOf('club_directory_settings', { p_club: clubId }, function (d) {
      return { ok: true, listed: !!(d && d.listed), city: (d && d.city) || '', personal: !!(d && d.personal) };
    });
  }
  function setDirectory(clubId, listed, city) {
    return rpcOf('set_club_directory', { p_club: clubId, p_listed: !!listed, p_city: city || null });
  }
  function setFollowNotify(teamId, start, end) {
    return rpcOf('set_follow_notify', { p_team: teamId, p_start: start, p_end: end });
  }
  function createInviteLink(clubId) {
    return rpcOf('create_invite_link', { p_club: clubId }, function (d) {
      return { ok: true, token: d };
    });
  }
  // Supporter side.
  function subscriptionClub(token) {
    return rpcOf(
      'subscription_club',
      { p_token: token },
      function (d) {
        return { ok: true, name: d && d.name };
      },
      true
    );
  }
  // src: the channel of the club kit read in the address (qr, poster, insta); the server keeps « link » otherwise.
  function acceptSubscription(token, src) {
    var args = { p_token: token };
    if (src) args.p_src = src;
    return rpcOf('accept_subscription', args, function (d) {
      return { ok: true, clubId: d && d.clubId, name: d && d.name };
    });
  }
  function mySubscriptions() {
    return rpcOf('my_subscriptions', {}, function (d) {
      return { ok: true, clubs: Array.isArray(d) ? d : [] };
    });
  }
  function followTeam(teamId, follow) {
    return rpcOf('follow_team', { p_team: teamId, p_follow: !!follow });
  }
  // Web Push (slice D2): the device of the supporter, saved and removed through functions.
  function savePush(endpoint, p256dh, auth) {
    return rpcOf('save_push_subscription', { p_endpoint: endpoint, p_p256dh: p256dh, p_auth: auth });
  }
  function removePush(endpoint) {
    return rpcOf('remove_push_subscription', { p_endpoint: endpoint });
  }
  function leaveClub(clubId) {
    return rpcOf('leave_club', { p_club: clubId });
  }
  function myLiveMatches() {
    return rpcOf('my_live_matches', {}, function (d) {
      return { ok: true, matches: Array.isArray(d) ? d : [] };
    });
  }

  // Deletes a match and its events from the server (SYS-SHARE-14, club admin only). NOT_FOUND: not an admin, or gone.
  function deleteMatch(matchId) {
    return rpcOf('delete_match', { p_match_id: matchId });
  }

  function revokeLink(linkId) {
    var c = client();
    if (!c) return Promise.resolve({ ok: false, error: 'SIGNED_OUT' });
    return Promise.resolve(c.rpc('revoke_share_link', { p_link_id: linkId })).then(function (r) {
      return r && r.error ? { ok: false, error: r.error.message } : { ok: true };
    }, failure);
  }

  return {
    list: list,
    fetchDocument: fetchDocument,
    uploadDocument: uploadDocument,
    matchState: matchState,
    createLink: createLink,
    listLinks: listLinks,
    createClubLink: createClubLink,
    listClubLinks: listClubLinks,
    teamCounts: teamCounts,
    setTeamFollowable: setTeamFollowable,
    createSubscriptionLink: createSubscriptionLink,
    listSubscriptionLinks: listSubscriptionLinks,
    subscriptionSources: subscriptionSources,
    createInviteLink: createInviteLink,
    setTeamVisibility: setTeamVisibility,
    directorySettings: directorySettings,
    setDirectory: setDirectory,
    setFollowNotify: setFollowNotify,
    subscriptionClub: subscriptionClub,
    acceptSubscription: acceptSubscription,
    mySubscriptions: mySubscriptions,
    followTeam: followTeam,
    leaveClub: leaveClub,
    savePush: savePush,
    removePush: removePush,
    myLiveMatches: myLiveMatches,
    revokeLink: revokeLink,
    deleteMatch: deleteMatch,
  };
});
