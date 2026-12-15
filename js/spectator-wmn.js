/* What Matters Now (« Ce qui compte maintenant »), the engine: detectors, relevance and the presentation policy.
 * Phase 1 of the spec: Momentum Shift, Serving Run, Comeback / Lead Change and Critical Score (set point, match point);
 * one primary insight, threshold, lifetimes, cooldown per type, replacement margin, dismissal.
 * Pure: no DOM, no storage; the detectors read only the rallies of the live set, the policy receives the clock.
 * Spec: docs/specs/UI-SPECTATOR-NOW.md (draft TO_DO/UI-SPECTATOR-NOW.md). */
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
    cooldownMs: 45000,
    replacementMargin: 15,
    weights: { magnitude: 0.25, recency: 0.2, matchImportance: 0.25, confidence: 0.15, novelty: 0.15 },
    recencyDecayPerRally: 20,
    momentumShift: { enabled: true, windowSize: 8, entryThreshold: 0.7, exitThreshold: 0.6 },
    serviceRun: { enabled: true, minRun: 4 },
    comeback: { enabled: true, minDeficit: 5 },
    leadChange: { enabled: true },
    criticalScore: { enabled: true, flowWindow: 5 },
  };
  // Priority classes (UI-SPECTATOR-NOW-33) and presentation priority (-34).
  var CLASS = { CRITICAL_SCORE: 1, COMEBACK: 2, LEAD_CHANGE: 2, MOMENTUM_SHIFT: 3, SERVICE_RUN: 5 };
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
    return Object.assign(c, extra || {});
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
  function criticalScore(input, cfg) {
    var rallies = input.rallies,
      n = rallies.length;
    if (!n) return [];
    var last = rallies[n - 1],
      t = target(input),
      side = last.homeScore > last.awayScore ? 'HOME' : last.awayScore > last.homeScore ? 'AWAY' : null;
    if (!side || scoreOf(last, side) < t - 1) return [];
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
        n - 1,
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

  // Candidates of the live set: a pure function of its rallies (UI-SPECTATOR-NOW-22).
  // input: { set, rallies: [{ id, winner, serving, homeScore, awayScore }], setsWon: { home, away }, rules }.
  function detect(input, cfg) {
    cfg = cfg && cfg.weights ? cfg : config(cfg);
    var rallies = (input && input.rallies) || [];
    if (!rallies.length) return [];
    var list = [];
    if (cfg.criticalScore.enabled) list = list.concat(criticalScore(input, cfg));
    list = list.concat(comebackAndLead(input, cfg));
    if (cfg.momentumShift.enabled) list = list.concat(momentumShift(input, cfg));
    if (cfg.serviceRun.enabled) list = list.concat(serviceRun(input, cfg));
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

    function eligible(c, now) {
      if (dismissed[c.id] || retired[c.id]) return false;
      if (c.priority === 'CRITICAL') return true; // a set or match point is never held back
      if (c.relevanceScore < cfg.threshold) return false;
      return !(lastByType[c.type] != null && now - lastByType[c.type] < cfg.cooldownMs);
    }
    function present(c, now) {
      shown = c;
      shownAt = now;
      lastByType[c.type] = now;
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
