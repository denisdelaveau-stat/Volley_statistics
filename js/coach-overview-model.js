/* « Vue coach » — what is happening in the set: the headline, the story of the score and where the points come from
   (product owner, 2026-12-11). Pure functions, no DOM: tests/unit/coach-overview.test.js. Spec: docs/specs/UI-COACH.md. */
(function () {
  'use strict';
  // A comeback needs this deficit, a run this many points in a row, a clear lead this gap.
  var COMEBACK = 4,
    RUN = 4,
    GAP = 4,
    OPENING = 5;

  // rallies = the rallies of the set in order { winner: 'team1' | 'team2', scoreA, scoreB }; target = 25 or 15.
  function story(rallies, target) {
    var diffs = [],
      low = null,
      run = 0,
      last = rallies[rallies.length - 1],
      a = last ? +last.scoreA || 0 : 0,
      b = last ? +last.scoreB || 0 : 0,
      diff = a - b;
    rallies.forEach(function (r, i) {
      var d = (+r.scoreA || 0) - (+r.scoreB || 0);
      diffs.push(d);
      if (d <= -COMEBACK && (!low || d < low.diff)) low = { index: i, diff: d, a: +r.scoreA || 0, b: +r.scoreB || 0 };
    });
    for (var i = rallies.length - 1; i >= 0 && rallies[i].winner === last.winner; i--) run++;
    var out = {
        a: a,
        b: b,
        diffs: diffs,
        low: low,
        run: run >= RUN ? { n: run, us: last.winner === 'team1' } : null,
        over: Math.max(a, b) >= (target || 25) && Math.abs(diff) >= 2,
      },
      from = low ? low.a + '-' + low.b : null,
      now = a + '-' + b;
    function phrase(key, tone, params) {
      out.key = key;
      out.tone = tone;
      out.params = Object.assign({ a: a, b: b }, params);
      out.ahead = tone !== 'bad';
      return out;
    }
    if (out.over) {
      if (diff < 0) return phrase('overLost', 'bad');
      return low ? phrase('overBack', 'good', { from: from, to: now }) : phrase('overWon', 'good');
    }
    var side = diff > 0 ? 'good' : diff < 0 ? 'bad' : 'even';
    if (rallies.length < OPENING) return phrase('start', side);
    if (low && diff >= 0) return phrase('back', 'good', { from: from, to: now });
    if (out.run) return phrase(out.run.us ? 'runUs' : 'runThem', out.run.us ? 'good' : 'bad', { n: out.run.n });
    if (Math.abs(diff) >= GAP) return phrase(diff > 0 ? 'lead' : 'trail', side, { n: Math.abs(diff) });
    return phrase('tight', side);
  }

  // The figures named under the headline, two at most: what works when we are ahead, what holds us back otherwise.
  // figures = [{ id, value, target, level: 'strong' | 'watch' | 'critical' | 'neutral' }].
  function reasons(figures, ahead) {
    return figures
      .filter(function (f) {
        return ahead ? f.level === 'strong' : f.level === 'watch' || f.level === 'critical';
      })
      .sort(function (x, y) {
        var mx = x.value - x.target,
          my = y.value - y.target;
        return ahead ? my - mx : mx - my;
      })
      .slice(0, 2)
      .map(function (f) {
        return f.id;
      });
  }

  // How each point of the set was won: our attacks, serves, blocks and the opponent's errors; their winners and our
  // errors. The action that ends a rally decides.
  function points(rallies) {
    var out = {
      us: { attack: 0, service: 0, block: 0, other: 0, oppError: 0, total: 0 },
      them: { earned: 0, ourError: 0, total: 0 },
    };
    rallies.forEach(function (r) {
      var actions = r.actions || [],
        e = actions[actions.length - 1] || {},
        own = e.player !== undefined && e.player !== 'A' && e.player !== 'T';
      if (r.winner === 'team1') {
        out.us.total++;
        if (own && e.result === 'point') out.us[out.us[e.action] === undefined ? 'other' : e.action]++;
        else out.us.oppError++;
      } else {
        out.them.total++;
        if (own && e.result === 'error') out.them.ourError++;
        else out.them.earned++;
      }
    });
    return out;
  }

  window.VolleyOverviewModel = { story: story, reasons: reasons, points: points };
})();
