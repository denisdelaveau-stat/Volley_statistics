"""Fake server of the synchronized capture: it stores the events and answers as Supabase does."""

SERVER = """
window.__shareCalls = []; window.__calls = []; window.__stored = []; window.__offline = false; window.__created = [];
(function () {
  var cc = __stub.createClient;
  __stub.createClient = function () {
    var c = cc();
    c.from = function () {
      var q = { select: function () { return q; }, eq: function () { return q; }, order: function () { return q; },
        then: function (ok, err) { return Promise.resolve({ data: [] }).then(ok, err); } };
      return q;
    };
    c.rpc = function (name, args) {
      window.__calls.push(name);
      if (window.__offline) return Promise.reject(new TypeError('Failed to fetch'));
      if (name === 'create_share_link') { window.__shareCalls.push(args.p_match_id); return Promise.resolve({ data: 'd4'.repeat(24) }); }
      if (name === 'register_match_team') {
        window.__teams = (window.__teams || []).concat([args]);
        if (window.__teamRefused) return Promise.resolve({ error: { message: 'TEAM_NOT_GIVEN' } });
        return Promise.resolve({ data: 'team-1' });
      }
      if (name === 'create_match') { window.__created.push(args.p_id); return Promise.resolve({ data: args.p_id }); }
      if (!args || !args.p_events) return Promise.resolve({ data: [] });
      var acks = [];
      args.p_events.forEach(function (e) {
        var known = window.__stored.filter(function (s) { return s.eventId === e.eventId; })[0];
        if (!known) { window.__stored.push(e); }
        acks.push({ eventId: e.eventId, status: 'ACKNOWLEDGED', idempotentReplay: !!known });
      });
      return Promise.resolve({ data: { acks: acks, acceptedUpTo: window.__stored.length } });
    };
    return c;
  };
})();
"""
