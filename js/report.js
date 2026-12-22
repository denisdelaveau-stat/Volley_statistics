/* VolleyLive — Match report generation (UI-REPORTS-GENERATION): load and validate a match document, normalise it into
   the rallies of the Coach View, build the report model (js/report-model.js) and render the HTML report
   (js/report-html.js). Used by « Rapports de match » (match-hub.js).
   Spec: docs/specs/UI-REPORTS-GENERATION.md. */
(function () {
  'use strict';
  var t = function (k, p) {
    return window.VolleyI18n.t(k, p);
  };

  function first() {
    for (var i = 0; i < arguments.length; i++) if (arguments[i] != null && arguments[i] !== '') return arguments[i];
    return null;
  }
  function eventId(e, i) {
    return String(first(e && e.eventId, e && e.id, 'i' + i));
  }
  // Substitution placed after the rally in which it was made (its event index `at`, DOM-SUBS).
  function subsOf(match, setRallies) {
    return (match.subs || []).map(function (s) {
      var rr = setRallies[+s.set] || [],
        count = 0,
        after = 0;
      rr.forEach(function (r) {
        count += (r.actions || []).length;
        if (count <= (+s.at || 0)) after++;
      });
      return { set: +s.set, out: s.out, in: s['in'], afterRally: after };
    });
  }

  // Load → validate → normalise → model (-01 to -03). Returns { model } or { error, detail }.
  function build(raw, options) {
    var P = window.VolleyCoachParts,
      A = window.VolleyAttackShare,
      M = window.VolleyReportModel,
      data;
    if (!raw) return { error: 'noMatch' };
    try {
      data = window.VolleyStatsAdapter.toCoachData(raw);
    } catch (error) {
      return { error: 'invalid', detail: error.message };
    }
    var events = (data.events || []).filter(Boolean);
    if (!events.length) return { error: 'noEvents' };
    var rallies = data.rallies || P.buildRallies(data.match, events),
      bySet = {};
    rallies.forEach(function (r) {
      (bySet[r.set] = bySet[r.set] || []).push(r);
    });
    var sets = Object.keys(bySet)
      .map(Number)
      .sort(function (a, b) {
        return a - b;
      })
      .map(function (setNo) {
        var rr = bySet[setNo],
          base = P.summaryRallies(rr);
        return {
          setNo: setNo,
          rallies: base.map(function (x, i) {
            var r = rr[i];
            return Object.assign({}, x, {
              actions: (r.actions || []).map(function (e) {
                return {
                  id: eventId(e, 0),
                  player: e.player,
                  action: e.action,
                  result: e.result,
                  // The one reception rule of the Coach View (DOM-THRESHOLDS-03): 0, 1 or 2.
                  grade: e.action === 'reception' ? window.VolleyPlayer.receptionGrade(e) : null,
                  scoreA: e.scoreA,
                  scoreB: e.scoreB,
                };
              }),
              attacks: A ? A.attacksOf(r.actions, r.serving === 'B') : [],
            });
          }),
        };
      });
    var match = data.match || {},
      team = match.team || {},
      timeouts = Array.isArray(data.timeouts) && data.timeouts.length ? data.timeouts : [];
    if (!timeouts.length && match.id && window.VolleyDomain && window.VolleyDomain.timeouts)
      timeouts = window.VolleyDomain.timeouts.read(match.id);
    var model = M.build({
      match: {
        id: match.id,
        name: match.name || '',
        date: String(first(match.matchDate, match.date, match.createdAt, raw.savedAt, '') || '').slice(0, 10),
        us: team.name || t('fullReport.us'),
        them: (match.opponent && match.opponent.name) || t('fullReport.them'),
        roster: team.roster || [],
        partial: String(match.status || '').toLowerCase() !== 'finished',
      },
      sets: sets,
      events: events.map(function (e, i) {
        return { id: eventId(e, i), set: e.set, action: e.action, scoreA: e.scoreA, scoreB: e.scoreB };
      }),
      timeouts: timeouts.map(function (x) {
        return { set: +x.set, team: x.team === 'OPP' ? 'OPP' : 'US', afterRally: +x.afterRally || 0 };
      }),
      subs: subsOf(match, bySet),
      appVersion: (options && options.appVersion) || '',
      generatedAt: (options && options.generatedAt) || new Date().toISOString(),
      settings: options && options.settings,
    });
    if (model.error) return { error: model.error };
    // A failed invariant aborts the generation with its diagnostic, and no file (-09).
    if (!model.invariants.ok) return { error: 'invariant', detail: model.invariants.failures.join(', ') };
    // The MVP chosen at the end of the match, on the cover (UI-COACH-MVP-40); « Pas de MVP » and undecided show nothing.
    var MV = window.VolleyMvpModel,
      mvp = MV ? MV.of(raw) : null;
    if (mvp && mvp.type !== 'NONE')
      model.mvp = {
        type: mvp.type,
        number: mvp.type === 'PLAYER' ? mvp.number : null,
        name: mvp.name || '',
        source: mvp.source,
        figures: MV.figures(mvp, data, team.roster || []),
      };
    return { model: model };
  }
  // options.note: a line under the title of a player page (UI-PLAYER-CARD-117, « Sélection personnalisée des
  // indicateurs »).
  function html(model, player, options) {
    return window.VolleyReportHtml.render(model, {
      t: t,
      lang: window.VolleyI18n.lang(),
      player: player || null,
      note: (options && options.note) || '',
    });
  }
  function errorText(result) {
    return t('fullReport.' + 'err_' + result.error) + (result.detail ? ' (' + result.detail + ')' : '');
  }

  window.VolleyReportBuild = { build: build, html: html, errorText: errorText };
})();
