/* Rebuilds a capture-v1 match document from the events of the server (slice A2, device 2).
 * Pure. Input: the rows of match_events in server order ({ event_type, payload }). The document has the shape the Coach
 * View, the reports and the Match Hub already read: { format, version, match, events, chartData, timeouts }.
 *   - match: the last MATCH_UPDATED, else MATCH_CREATED (payload.match);
 *   - events: ACTION_RECORDED and LINEUP_CHANGED payloads in server order, without those cancelled by EVENT_VOIDED;
 *   - chartData: the scoring rallies of the current set, as the capture screen rebuilds them (rebuildData).
 * Spec: docs/specs/SYS-SHARE.md, SYS-SERVER. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VolleySyncDocument = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function chartPoints(events, currentSet) {
    var out = [];
    events.forEach(function (e) {
      if ((e.set || 1) !== currentSet || !e.winningTeam) return;
      out.push({
        n: out.length + 1,
        a: e.scoreA,
        b: e.scoreB,
        w: e.winningTeam === 'team1' ? 'A' : 'B',
        c: e.player === 'A' ? 0 : e.player,
        action: e.action,
        result: e.result,
        winningTeam: e.winningTeam,
        pointOrigin: e.pointOrigin,
        ts: e.timestamp,
      });
    });
    return out;
  }

  // Returns null when the server has no match definition yet (nothing to show).
  function build(rows, savedAt) {
    var match = null,
      voided = {},
      list = [];
    rows.forEach(function (r) {
      var p = r.payload || {};
      if ((r.event_type === 'MATCH_CREATED' || r.event_type === 'MATCH_UPDATED') && p.match) match = p.match;
      else if (r.event_type === 'EVENT_VOIDED' && p.voids) voided[p.voids] = true;
    });
    if (!match) return null;
    rows.forEach(function (r) {
      if ((r.event_type === 'ACTION_RECORDED' || r.event_type === 'LINEUP_CHANGED') && r.payload) {
        if (!voided[r.payload.eventId]) list.push(r.payload);
      }
    });
    return {
      format: 'volley-live-capture',
      version: 1,
      savedAt: savedAt || null,
      match: match,
      events: list,
      chartData: chartPoints(list, match.currentSet || 1),
      timeouts: [],
    };
  }

  function kindOf(e) {
    return e.type === 'SUBSTITUTION' || e.eventType === 'SUBSTITUTION' || e.action === 'substitution'
      ? 'LINEUP_CHANGED'
      : 'ACTION_RECORDED';
  }

  // The events that bring a match file (a document) to the server as a new synchronized match (SYS-SHARE-13).
  // Pure and deterministic: the same file gives the same events with the same ids and payloads, so a second import,
  // from any device, is acknowledged as a replay and adds nothing. ids = { serverMatchId, clubId, clientId }.
  function importDrafts(doc, ids) {
    if (!doc || !doc.match || !ids || !ids.serverMatchId) return [];
    var match = JSON.parse(JSON.stringify(doc.match));
    match.capture = {
      mode: 'synchronized',
      serverMatchId: ids.serverMatchId,
      clubId: ids.clubId,
      clientId: ids.clientId,
    };
    var drafts = [
      { eventId: 'match-' + ids.serverMatchId, eventType: 'MATCH_CREATED', payload: { match: match } },
      { eventId: 'start-' + ids.serverMatchId, eventType: 'MATCH_STARTED', payload: {} },
    ];
    (Array.isArray(doc.events) ? doc.events : []).forEach(function (e, i) {
      if (!e || typeof e !== 'object') return;
      var payload = JSON.parse(JSON.stringify(e));
      if (!payload.eventId) payload.eventId = 'imp-' + i + '-' + ids.serverMatchId;
      drafts.push({ eventId: payload.eventId, eventType: kindOf(payload), payload: payload });
    });
    if (match.status === 'completed')
      drafts.push({ eventId: 'end-' + ids.serverMatchId, eventType: 'MATCH_ENDED', payload: {} });
    return drafts.map(function (d) {
      d.provenance = 'IMPORT';
      return d;
    });
  }

  return { build: build, chartPoints: chartPoints, importDrafts: importDrafts };
});
