/* What Matters Now (« Ce qui compte maintenant »), the engine: detectors, relevance and the presentation policy.
 * Phase 1 of the spec: Momentum Shift, Serving Run, Comeback / Lead Change and Critical Score (set point, match point);
 * phase 2: Rotation to Watch, Player Hot Stretch and Performance Change (positive reception), about HOME only;
 * one primary insight, threshold, lifetimes, cooldown per type, replacement margin, dismissal.
 * Pure: no DOM, no storage; the detectors read only the rallies of the live set, the policy receives the clock.
 * Spec: docs/specs/UI-SPECTATOR.md (UI-SPECTATOR-16; what is not built yet: Backlog/APRES-1.0.md). */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VolleyWmn = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  // Defaults; VolleySpectatorConfig.insights overrides them (UI-SPECTATOR-NOW-27).
  var DEFAULTS = {
    threshold: 70,
    minLifetimeMs: 12000,
    maxLifetimeMs: 30000,
    cooldownMs: 360000,
    replacementMargin: 15,
    weights: { magnitude: 0.25, recency: 0.2, matchImportance: 0.25, confidence: 0.15, novelty: 0.15 },
    recencyDecayPerRally: 20,
    momentumShift: { enabled: true, windowSize: 8, entryThreshold: 0.7, exitThreshold: 0.6, maxLeadAtStart: 4 },
    serviceRun: { enabled: true, minRun: 4, maxLeadAtStart: 4 },
    comeback: { enabled: true, minDeficit: 5 },
    leadChange: { enabled: true },
    criticalScore: { enabled: true, flowWindow: 5 },
    rotationToWatch: { enabled: true, minSample: 6, minDifferential: 4 },
    playerHotStretch: { enabled: true, minStreak: 3 },
    performanceChange: { enabled: true, minSample: 10, minChange: 15 },
  };
  // Priority classes (UI-SPECTATOR-NOW-33) and presentation priority (-34).
  var CLASS = {
    CRITICAL_SCORE: 1,
    COMEBACK: 2,
    LEAD_CHANGE: 2,
    MOMENTUM_SHIFT: 3,
    ROTATION_TO_WATCH: 4,
    SERVICE_RUN: 5,
    PLAYER_HOT_STRETCH: 5,
    PERFORMANCE_CHANGE: 6,
  };
  // Insights that tell the same story, a team on a run: after one of them about a team, another one about that team waits
  // for the cooldown unless it is of a higher class (a comeback after a momentum shift is news; a service run is not).
  var FAMILY = {
    MOMENTUM_SHIFT: 'RUN',
    SERVICE_RUN: 'RUN',
    COMEBACK: 'RUN',
    LEAD_CHANGE: 'RUN',
  };
  var PRIORITY = { 1: 'CRITICAL', 2: 'HIGH', 3: 'HIGH', 4: 'NORMAL', 5: 'NORMAL', 6: 'NORMAL' };

  function merge(base, over) {
    var out = {};
    Object.keys(base).forEach(function (k) {
      var b = base[k],
        o = over && over[k];
      out[k] =
        b && typeof b === 'object' && !Array.isArray(b) ? merge(b, o || {}) : o === undefined || o === null ? b : o;
    });
    return out;
  }
  function config(over) {
    return merge(DEFAULTS, over || {});
  }
  function clamp(v) {
    return Math.max(0, Math.min(100, Math.round(v)));
  }
  function other(side) {
    return side === 'HOME' ? 'AWAY' : 'HOME';
  }
  function scoreOf(r, side) {
    return side === 'HOME' ? r.homeScore : r.awayScore;
  }
  // Target of the set and whether it is the deciding set (DOM-MATCH-06 to -08; match.rules of SYS-JSON-06).
  function target(input) {
    var rules = input.rules || {},
      toWin = rules.setsToWin === 2 ? 2 : 3,
      deciding = toWin * 2 - 1;
    return input.set === deciding ? rules.decidingSetPoints || 15 : rules.setPoints || 25;
  }
  // How late the set is, 0..100: the higher score against the target.
  function importance(input, r) {
    var t = target(input),
      progress = Math.min(1, Math.max(r.homeScore, r.awayScore) / t);
    return 30 + 70 * progress;
  }
  function relevance(dims, cfg) {
    var w = cfg.weights;
    return clamp(
      w.magnitude * dims.magnitude +
        w.recency * dims.recency +
        w.matchImportance * dims.matchImportance +
        w.confidence * dims.confidence +
        w.novelty * dims.novelty
    );
  }
  function recency(cfg, rallies, triggerIndex) {
    return clamp(100 - cfg.recencyDecayPerRally * (rallies.length - 1 - triggerIndex));
  }
  function seq(rallies, from, to) {
    return rallies
      .slice(from, to + 1)
      .map(function (r) {
        return r.winner === 'HOME' ? 'H' : 'A';
      })
      .join('');
  }
  function candidate(type, team, input, triggerIndex, dims, evidence, extra, cfg) {
    var rallies = input.rallies,
      cls = CLASS[type],
      trigger = rallies[triggerIndex];
    var c = {
      id: type + ':' + input.set + ':' + team + ':' + (trigger.id || triggerIndex),
      type: type,
      class: cls,
      priority: PRIORITY[cls],
      team: team,
      setNumber: input.set,
      relevanceScore: relevance(dims, cfg),
      evidence: evidence,
      sourceRallyIds: [trigger.id],
      targetView:
        type === 'MOMENTUM_SHIFT'
          ? 'MOMENTUM'
          : type === 'SERVICE_RUN' || type === 'CRITICAL_SCORE'
            ? 'TIMELINE'
            : 'SCORE_EVOLUTION',
    };
    Object.assign(c, extra || {});
    if (c.playerId) c.id += ':' + c.playerId; // one instance per player
    return c;
  }

  // Momentum Shift (UI-SPECTATOR-NOW-09, -32): a team reaches the entry share of the full momentum window; the insight
  // holds while its share stays at or above the exit share (hysteresis).
  function momentumShift(input, cfg) {
    var o = cfg.momentumShift,
      rallies = input.rallies,
      n = rallies.length,
      w = o.windowSize;
    if (n < w) return [];
    function share(i, side) {
      var won = 0;
      for (var j = i - w + 1; j <= i; j++) if (rallies[j].winner === side) won++;
      return won / w;
    }
    var out = [];
    ['HOME', 'AWAY'].forEach(function (side) {
      if (share(n - 1, side) < o.exitThreshold) return;
      // Walk back while the condition held; the trigger is where the share first reached the entry threshold.
      var start = n - 1;
      while (start - 1 >= w - 1 && share(start - 1, side) >= o.exitThreshold) start--;
      var trig = -1;
      for (var i = start; i < n; i++)
        if (share(i, side) >= o.entryThreshold) {
          trig = i;
          break;
        }
      if (trig < 0) return;
      // A team already well ahead when its run began only widens a lead the scoreboard shows: nothing new to say.
      var before = trig - w >= 0 ? rallies[trig - w] : null;
      if (before && scoreOf(before, side) - scoreOf(before, other(side)) > o.maxLeadAtStart) return;
      var won = Math.round(share(n - 1, side) * w),
        streak = 0;
      for (var k = n - 1; k >= 0 && rallies[k].winner === rallies[n - 1].winner; k--) streak++;
      out.push(
        candidate(
          'MOMENTUM_SHIFT',
          side,
          input,
          trig,
          {
            magnitude: (won / w) * 100,
            recency: recency(cfg, rallies, trig),
            matchImportance: importance(input, rallies[n - 1]),
            confidence: 100,
            novelty: 100,
          },
          [
            { metric: 'won', value: won },
            { metric: 'window', value: w },
            { metric: 'sequence', value: seq(rallies, n - w, n - 1) },
            { metric: 'streakTeam', value: rallies[n - 1].winner },
            { metric: 'streak', value: streak },
          ],
          null,
          cfg
        )
      );
    });
    return out;
  }

  // Serving Run (UI-SPECTATOR-NOW-10): consecutive break points of one team, still going on the last rally.
  function serviceRun(input, cfg) {
    var rallies = input.rallies,
      n = rallies.length;
    if (!n) return [];
    var last = rallies[n - 1];
    if (!last.serving || last.winner !== last.serving) return [];
    var run = 0;
    for (var i = n - 1; i >= 0 && rallies[i].winner === last.winner && rallies[i].serving === last.winner; i--) run++;
    if (run < cfg.serviceRun.minRun) return [];
    // As for the momentum: a run that only widens a large lead says nothing the scoreboard does not.
    var side = last.winner,
      before = n - run - 1 >= 0 ? rallies[n - run - 1] : null;
    if (before && scoreOf(before, side) - scoreOf(before, other(side)) > cfg.serviceRun.maxLeadAtStart) return [];
    var first = n - run,
      trig = first + cfg.serviceRun.minRun - 1;
    return [
      candidate(
        'SERVICE_RUN',
        last.winner,
        input,
        first,
        {
          magnitude: Math.min(100, 55 + 15 * (run - cfg.serviceRun.minRun)),
          recency: 100,
          matchImportance: importance(input, last),
          confidence: 100,
          novelty: 100,
        },
        [
          { metric: 'run', value: run },
          { metric: 'sequence', value: seq(rallies, Math.max(0, first - 1), n - 1) },
        ],
        { triggerIndex: trig },
        cfg
      ),
    ];
  }

  // Comeback (UI-SPECTATOR-NOW-13) and Lead Change (-14): the trigger is the rally where the team caught up / took the
  // lead; the insight holds while the team is level or ahead (comeback) or ahead (lead change).
  function comebackAndLead(input, cfg) {
    var rallies = input.rallies,
      n = rallies.length,
      out = [];
    if (!n) return out;
    var last = rallies[n - 1];
    ['HOME', 'AWAY'].forEach(function (side) {
      var diff = function (r) {
        return scoreOf(r, side) - scoreOf(r, other(side));
      };
      if (diff(last) < 0) return;
      // Start of the current level-or-ahead stretch.
      var start = n - 1;
      while (start - 1 >= 0 && diff(rallies[start - 1]) >= 0) start--;
      var deficit = 0;
      for (var i = start - 1; i >= 0 && diff(rallies[i]) < 0; i--) deficit = Math.max(deficit, -diff(rallies[i]));
      var cb = cfg.comeback;
      if (cb.enabled && start > 0 && deficit >= cb.minDeficit) {
        var r = rallies[start];
        out.push(
          candidate(
            'COMEBACK',
            side,
            input,
            start,
            {
              magnitude: Math.min(100, 50 + 10 * deficit),
              recency: recency(cfg, rallies, start),
              matchImportance: importance(input, last),
              confidence: 100,
              novelty: 100,
            },
            [
              { metric: 'deficit', value: deficit },
              { metric: 'homeScore', value: r.homeScore },
              { metric: 'awayScore', value: r.awayScore },
              { metric: 'tied', value: diff(r) === 0 ? 1 : 0 },
            ],
            null,
            cfg
          )
        );
        return;
      }
      if (!cfg.leadChange.enabled || diff(last) <= 0) return;
      // Lead change: the team leads now and the last leader before its lead was the other team.
      var lead = n - 1;
      while (lead - 1 >= 0 && diff(rallies[lead - 1]) > 0) lead--;
      var before = null;
      for (var j = lead - 1; j >= 0; j--)
        if (diff(rallies[j]) !== 0) {
          before = diff(rallies[j]) < 0 ? other(side) : side;
          break;
        }
      if (before !== other(side)) return;
      var rl = rallies[lead];
      out.push(
        candidate(
          'LEAD_CHANGE',
          side,
          input,
          lead,
          {
            magnitude: 30,
            recency: recency(cfg, rallies, lead),
            matchImportance: importance(input, last),
            confidence: 60,
            novelty: 100,
          },
          [
            { metric: 'homeScore', value: rl.homeScore },
            { metric: 'awayScore', value: rl.awayScore },
          ],
          null,
          cfg
        )
      );
    });
    return out;
  }

  // Critical Score Context (UI-SPECTATOR-NOW-15, -16): set point or match point at the current score, with the recent
  // flow that the scoreboard does not give.
  function leaderAtPoint(r, side, t) {
    return scoreOf(r, side) > scoreOf(r, other(side)) && scoreOf(r, side) >= t - 1;
  }
  function criticalScore(input, cfg) {
    var rallies = input.rallies,
      n = rallies.length;
    if (!n) return [];
    var last = rallies[n - 1],
      t = target(input),
      side = last.homeScore > last.awayScore ? 'HOME' : last.awayScore > last.homeScore ? 'AWAY' : null;
    if (!side || scoreOf(last, side) < t - 1) return [];
    // One instance for the whole run of set points of that team (-31): its trigger is the first of them, and the
    // evidence follows the current score.
    var start = n - 1;
    while (start - 1 >= 0 && leaderAtPoint(rallies[start - 1], side, t)) start--;
    var toWin = (input.rules || {}).setsToWin === 2 ? 2 : 3,
      won = ((input.setsWon || {})[side.toLowerCase()] || 0) === toWin - 1,
      k = Math.min(cfg.criticalScore.flowWindow, n),
      leaderWon = 0;
    for (var i = n - k; i < n; i++) if (rallies[i].winner === side) leaderWon++;
    var flowTeam = leaderWon * 2 >= k ? side : other(side);
    return [
      candidate(
        'CRITICAL_SCORE',
        side,
        input,
        start,
        { magnitude: 100, recency: 100, matchImportance: 100, confidence: 100, novelty: 100 },
        [
          { metric: 'point', value: won ? 'MATCH' : 'SET' },
          { metric: 'leadScore', value: scoreOf(last, side) },
          { metric: 'trailScore', value: scoreOf(last, other(side)) },
          { metric: 'flowTeam', value: flowTeam },
          { metric: 'flowWon', value: flowTeam === side ? leaderWon : k - leaderWon },
          { metric: 'flowWindow', value: k },
          { metric: 'sequence', value: seq(rallies, n - k, n - 1) },
        ],
        null,
        cfg
      ),
    ];
  }

  // ---- Phase 2: HOME only, the only team whose players, rotations and receptions are recorded (UI-SPECTATOR-NOW-08).

  // The rotation HOME plays after a side-out: the setter moves one position on (P3 → P2, P1 → P6).
  function nextRotation(r) {
    return r === 1 ? 6 : r - 1;
  }
  // Rotation to Watch (UI-SPECTATOR-NOW-11): HOME wins the serve back and enters a rotation whose point differential in
  // the match is large; at least minSample completed rallies in it. Holds while HOME stays in that rotation.
  function rotationToWatch(input, cfg) {
    var o = cfg.rotationToWatch,
      rallies = input.rallies,
      n = rallies.length;
    // The entering rally: the last side-out of HOME, with only rallies of the new rotation after it.
    for (var t = n - 1; t >= 0; t--) {
      var r = rallies[t];
      if (r.winner === 'HOME' && r.serving === 'AWAY' && r.rotation) break;
      if (r.rotation == null) return [];
    }
    if (t < 0) return [];
    var rot = nextRotation(rallies[t].rotation);
    for (var k = t + 1; k < n; k++) if (rallies[k].rotation !== rot) return [];
    var before = (input.history || []).concat(rallies.slice(0, t + 1)),
      won = 0,
      lost = 0,
      allWon = 0;
    before.forEach(function (x) {
      if (x.winner === 'HOME') allWon++;
      if (x.rotation !== rot) return;
      if (x.winner === 'HOME') won++;
      else if (x.winner === 'AWAY') lost++;
    });
    var played = won + lost,
      diff = won - lost;
    if (played < o.minSample || Math.abs(diff) < o.minDifferential) return [];
    // Materially different from the team: the share of points won in the rotation departs from the team share by 15 %.
    var teamShare = before.length ? allWon / before.length : 0.5;
    if (Math.abs(won / played - teamShare) < 0.15) return [];
    return [
      candidate(
        'ROTATION_TO_WATCH',
        'HOME',
        input,
        t,
        {
          magnitude: Math.min(100, 40 + 10 * Math.abs(diff)),
          recency: recency(cfg, rallies, t),
          matchImportance: importance(input, rallies[n - 1]),
          confidence: Math.min(100, (played / (2 * o.minSample)) * 100),
          novelty: 100,
        },
        [
          { metric: 'rotation', value: 'P' + rot },
          { metric: 'differential', value: diff },
          { metric: 'won', value: won },
          { metric: 'lost', value: lost },
        ],
        { rotation: 'P' + rot, targetView: 'FOCUS', targetContext: { rotation: 'P' + rot } },
        cfg
      ),
    ];
  }

  // Player Hot Stretch (UI-SPECTATOR-NOW-12): the last recorded attacks of a HOME player are all points (a neutral or a
  // faulty attack breaks the series), at least minStreak, the last one in this set. Holds while the series goes on.
  function playerHotStretch(input, cfg) {
    var o = cfg.playerHotStretch,
      rallies = input.rallies,
      byPlayer = {};
    (input.history || []).concat(rallies).forEach(function (r, i) {
      (r.actions || []).forEach(function (a) {
        if (a.skill !== 'ATTACK' || !a.playerId) return;
        (byPlayer[a.playerId] || (byPlayer[a.playerId] = [])).push({ a: a, at: r });
      });
    });
    var out = [];
    Object.keys(byPlayer).forEach(function (id) {
      var list = byPlayer[id],
        k = 0;
      for (var i = list.length - 1; i >= 0 && list[i].a.outcome === 'point'; i--) k++;
      if (k < o.minStreak) return;
      var third = list[list.length - k + o.minStreak - 1],
        t = rallies.indexOf(third.at);
      if (t < 0 || rallies.indexOf(list[list.length - 1].at) < 0) return; // the series must show in this set
      var p = list[list.length - 1].a;
      out.push(
        candidate(
          'PLAYER_HOT_STRETCH',
          'HOME',
          input,
          t,
          {
            magnitude: Math.min(100, 50 + 15 * (k - o.minStreak)),
            recency: recency(cfg, rallies, rallies.indexOf(list[list.length - 1].at)),
            matchImportance: importance(input, rallies[rallies.length - 1]),
            confidence: 100,
            novelty: 100,
          },
          [
            { metric: 'number', value: p.number },
            { metric: 'name', value: p.name || '' },
            { metric: 'points', value: k },
            { metric: 'attacks', value: k },
          ],
          { playerId: p.playerId, targetView: 'PLAYER', targetContext: { number: p.number } },
          cfg
        )
      );
    });
    return out;
  }

  // Performance Change (UI-SPECTATOR-NOW-17): the good-reception share of HOME (grade 2 of DOM-THRESHOLDS-03) in this set
  // against the sets before, both with the standard sample of DOM-THRESHOLDS-10; nothing below it.
  function performanceChange(input, cfg) {
    var o = cfg.performanceChange,
      rallies = input.rallies;
    function tally(list) {
      var n = 0,
        good = 0;
      list.forEach(function (r) {
        (r.actions || []).forEach(function (a) {
          if (a.skill !== 'RECEPTION' || a.grade == null) return;
          n++;
          if (a.grade === 2) good++;
        });
      });
      return { n: n, good: good };
    }
    var earlier = tally(input.history || []);
    if (earlier.n < o.minSample) return [];
    var e = Math.round((earlier.good / earlier.n) * 100),
      trig = -1,
      now = null;
    for (var i = 0; i < rallies.length; i++) {
      var c = tally(rallies.slice(0, i + 1));
      if (c.n < o.minSample) continue;
      var pct = Math.round((c.good / c.n) * 100),
        holds = Math.abs(pct - e) >= o.minChange;
      if (holds && trig < 0) trig = i;
      if (!holds) trig = -1;
      now = { pct: pct, n: c.n };
    }
    if (trig < 0) return [];
    return [
      candidate(
        'PERFORMANCE_CHANGE',
        'HOME',
        input,
        trig,
        {
          magnitude: Math.min(100, 40 + 2 * Math.abs(now.pct - e)),
          recency: recency(cfg, rallies, trig),
          matchImportance: importance(input, rallies[rallies.length - 1]),
          confidence: Math.min(100, (now.n / (2 * o.minSample)) * 100),
          novelty: 100,
        },
        [
          { metric: 'before', value: e },
          { metric: 'now', value: now.pct },
          { metric: 'beforeCount', value: earlier.n },
          { metric: 'nowCount', value: now.n },
        ],
        { targetView: 'FOCUS', targetContext: { metric: 'reception' } },
        cfg
      ),
    ];
  }

  // The set is won on the score (target reached with two points ahead): nothing is said until the next set starts.
  function setOver(input, last) {
    var t = target(input),
      hi = Math.max(last.homeScore, last.awayScore),
      lo = Math.min(last.homeScore, last.awayScore);
    return hi >= t && hi - lo >= 2;
  }

  // Candidates of the live set: a pure function of its rallies (UI-SPECTATOR-NOW-22).
  // input: { set, rallies: [{ id, winner, serving, homeScore, awayScore }], setsWon: { home, away }, rules }.
  function detect(input, cfg) {
    cfg = cfg && cfg.weights ? cfg : config(cfg);
    var rallies = (input && input.rallies) || [];
    if (!rallies.length || setOver(input, rallies[rallies.length - 1])) return [];
    var list = [];
    if (cfg.criticalScore.enabled) list = list.concat(criticalScore(input, cfg));
    list = list.concat(comebackAndLead(input, cfg));
    if (cfg.momentumShift.enabled) list = list.concat(momentumShift(input, cfg));
    if (cfg.serviceRun.enabled) list = list.concat(serviceRun(input, cfg));
    if (cfg.rotationToWatch.enabled) list = list.concat(rotationToWatch(input, cfg));
    if (cfg.playerHotStretch.enabled) list = list.concat(playerHotStretch(input, cfg));
    if (cfg.performanceChange.enabled) list = list.concat(performanceChange(input, cfg));
    return list.sort(better);
  }
  function better(a, b) {
    return a.class - b.class || b.relevanceScore - a.relevanceScore;
  }

  // The presentation policy (UI-SPECTATOR-NOW-26, -28 to -36, -50): keeps the time-based state apart from detection.
  function policy(cfg) {
    cfg = cfg && cfg.weights ? cfg : config(cfg);
    var shown = null,
      shownAt = 0,
      lastByType = {},
      dismissed = {},
      retired = {}; // ids that expired: never shown again

    function coolKey(c) {
      return (FAMILY[c.type] || c.type) + ':' + c.team;
    }
    function eligible(c, now) {
      if (dismissed[c.id] || retired[c.id]) return false;
      if (c.priority === 'CRITICAL') return true; // a set or match point is never held back
      if (c.relevanceScore < cfg.threshold) return false;
      // The cooldown is per type (or family) and team: the same kind of news about the same team waits; a swing to the
      // other team does not, nor a story of a higher class.
      var last = lastByType[coolKey(c)];
      return !(last && now - last.at < cfg.cooldownMs && last.class <= c.class);
    }
    function present(c, now) {
      shown = c;
      shownAt = now;
      lastByType[coolKey(c)] = { at: now, class: c.class };
      return shown;
    }
    // Returns the insight to show now, or null.
    function step(candidates, now) {
      candidates = candidates || [];
      if (shown) {
        var same = candidates.filter(function (c) {
          return c.id === shown.id;
        })[0];
        var age = now - shownAt;
        if (!same || dismissed[shown.id])
          shown = null; // condition over or invalidated (-25, -61)
        else if (shown.priority !== 'CRITICAL' && age >= cfg.maxLifetimeMs) {
          retired[shown.id] = true;
          shown = null;
        } else shown = Object.assign(same, { shownAt: shownAt }); // fresh evidence, same instance (-31)
      }
      var best = candidates
        .filter(function (c) {
          return (!shown || c.id !== shown.id) && eligible(c, now);
        })
        .sort(better)[0];
      if (!best) return shown;
      if (!shown) return present(best, now);
      if (best.class < shown.class) return present(best, now);
      if (now - shownAt >= cfg.minLifetimeMs && best.relevanceScore >= shown.relevanceScore + cfg.replacementMargin)
        return present(best, now);
      return shown;
    }
    function dismiss(id) {
      dismissed[id] = true;
      if (shown && shown.id === id) shown = null;
    }
    // When the policy should be asked again even without a new event (expiry, end of the minimum lifetime).
    function nextCheck(now) {
      if (!shown || shown.priority === 'CRITICAL') return null;
      var a = shownAt + cfg.minLifetimeMs,
        b = shownAt + cfg.maxLifetimeMs;
      return a > now ? a : b > now ? b : now;
    }
    return {
      step: step,
      dismiss: dismiss,
      nextCheck: nextCheck,
      current: function () {
        return shown;
      },
    };
  }

  return { DEFAULTS: DEFAULTS, config: config, detect: detect, policy: policy };
});
