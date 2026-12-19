/* VolleyLive — player model: every figure of one player, computed once (spec docs/specs/UI-PLAYER-CARD.md, 4.2 and 4.14).
   Spec: docs/specs/UI-PLAYER-CARD.md.

   Pure module: no DOM, no storage. It reads the Coach or Spectator data built by statistics/adapter.js
   ({ match, events, rallies, explicitContext }), the rules of coach-live-config.js (window.VolleyCoachConfig: outcome
   map, status limits, performanceThresholds) and, when loaded, the rotation engine (window.VolleyRotation) and the
   attack share model (window.VolleyAttackShare). Unit tests: tests/unit/player-model.test.js.

     VolleyPlayer.distribution(source, number, scope) -> { total, sample, byPlayer[], byRole[] } (setter, -100)
     VolleyPlayer.identity(source, number)        -> { number, name, role, roleKey, zone, presence }
     VolleyPlayer.stats(source, number, scope)    -> figures of the scope (section 6 of the spec), frozen
     VolleyPlayer.indicators(role)                -> the indicators of the position in one list, the main one first
     VolleyPlayer.tiers(role)                     -> { K1, K2, K3 } default table of -106 (Duel and LIVE COURT only)
     scope = { kind: 'set', set: n } | { kind: 'match' } | { kind: 'last10' } */
(function (root) {
  'use strict';

  var SKILLS = ['attack', 'block', 'reception', 'defense', 'service', 'set', 'freeball'];
  var POINT_ACTIONS = ['attack', 'block', 'service'];
  var ROLE_KEY = {
    set: 'setter',
    setter: 'setter',
    s: 'setter',
    lib: 'libero',
    libero: 'libero',
    l: 'libero',
    opposite: 'opp',
    opp: 'opp',
    oh: 'oh',
    mb: 'mb',
  };
  var ROLE_CODE = { setter: 'S', oh: 'OH', mb: 'MB', opp: 'OPP', libero: 'L' };
  var CODE_KEY = { S: 'setter', OH: 'oh', MB: 'mb', OPP: 'opp', L: 'libero' };
  var POS = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'];

  // Indicator catalogue (UI-COACH-COMPARE 4.3): kind, unit, and the skill whose actions it reads.
  var METRICS = {
    attackEfficiency: { kind: 'PERFORMANCE', unit: '%', skill: 'attack', signed: true },
    receptionQuality: { kind: 'PERFORMANCE', unit: '%', skill: 'reception' },
    defenceQuality: { kind: 'PERFORMANCE', unit: '%', skill: 'defense' },
    serveEffectiveness: { kind: 'PERFORMANCE', unit: '%', skill: 'service' },
    blockImpact: { kind: 'PERFORMANCE', unit: '/set', skill: 'block' },
    setQuality: { kind: 'PERFORMANCE', unit: '%', skill: 'set' },
    attackOnSets: { kind: 'PERFORMANCE', unit: '%', skill: 'set', signed: true },
    attackInvolvement: { kind: 'WORKLOAD', unit: '%', skill: 'attack' },
  };
  var METRIC_ORDER = Object.keys(METRICS);

  // Default tiers per position (-106).
  var DEFAULT_TIERS = {
    OH: {
      K1: ['attackEfficiency', 'receptionQuality', 'defenceQuality'],
      K2: ['serveEffectiveness', 'blockImpact', 'attackInvolvement'],
      K3: [],
    },
    OPP: {
      K1: ['attackEfficiency', 'blockImpact', 'serveEffectiveness'],
      K2: ['defenceQuality', 'attackInvolvement'],
      K3: ['receptionQuality'],
    },
    MB: {
      K1: ['attackEfficiency', 'blockImpact'],
      K2: ['serveEffectiveness', 'attackInvolvement'],
      K3: ['defenceQuality'],
    },
    S: {
      K1: ['attackOnSets', 'defenceQuality'],
      K2: ['serveEffectiveness', 'blockImpact'],
      K3: ['attackEfficiency', 'receptionQuality'],
    },
    L: {
      K1: ['receptionQuality', 'defenceQuality'],
      K2: [],
      K3: [],
    },
  };

  // ------------------------------------------------------------------ small helpers
  function cfg() {
    return root.VolleyCoachConfig || {};
  }
  function thresholds() {
    return cfg().performanceThresholds || {};
  }
  function same(a, b) {
    return String(a) === String(b);
  }
  function own(e) {
    return !!e && e.player !== 'A' && e.player !== 'T' && e.action !== 'substitution';
  }
  function outcome(e) {
    var key = String((e && e.result) || '').toLowerCase();
    return (cfg().outcome || {})[key] || 'neutral';
  }
  function count(list, fn) {
    var n = 0;
    for (var i = 0; i < list.length; i++) if (fn(list[i])) n++;
    return n;
  }
  function pct(n, d) {
    return d ? (n * 100) / d : null;
  }
  function roleKey(position) {
    var v = String(position || '').toLowerCase();
    return ROLE_KEY[v] || CODE_KEY[v.toUpperCase()] || v || null;
  }
  function qualityValue(e) {
    return String((e && e.quality) || (e && e.grade) || '').toLowerCase();
  }
  // Reception grade (DOM-THRESHOLDS-03), the one rule of every reception figure: 0 = point lost (direct fault),
  // 1 = poor reception, ball still in play, 2 = good reception. A recorded quality wins over the result (perfect or
  // positive = 2, anything lower in play = 1; a 0 without any result stays a 0); else Point = 2, Continue = 1.
  function receptionGrade(e) {
    var o = outcome(e);
    if (o === 'negative') return 0;
    var quality = qualityValue(e);
    if (!e.result && (quality === '0' || quality === 'negative')) return 0;
    var graded = { 3: 2, 2: 2, 1: 1, 0: 1, perfect: 2, excellent: 2, positive: 2, good: 2, poor: 1, negative: 1 }[
      quality
    ];
    return graded != null ? graded : o === 'positive' ? 2 : 1;
  }
  // The sets read by their recorded quality: perfect or positive is a ✓, a fault a ✕, anything else in play. Empty
  // when no set says anything about its quality (no grade, no ✓): « continue » and faults alone would give 0 %.
  function gradedSets(events) {
    var good = { 3: 1, 2: 1, perfect: 1, excellent: 1, positive: 1, good: 1 };
    if (
      !events.some(function (e) {
        return qualityValue(e) || outcome(e) === 'positive';
      })
    )
      return [];
    return events.map(function (e) {
      var o = outcome(e);
      return Object.assign({}, e, {
        result: o === 'negative' ? 'error' : o === 'positive' || good[qualityValue(e)] ? 'point' : 'continue',
      });
    });
  }
  // A serve is graded on the reception of the opponent: 'ace', 'good' (they receive badly), 'average' (they receive
  // well) or 'fault'; null for a ball in play whose quality was not recorded.
  function serveGrade(e) {
    var o = outcome(e);
    if (o === 'positive') return 'ace';
    if (o === 'negative') return 'fault';
    var q = qualityValue(e);
    if (!q) return null;
    return ['3', '2', 'perfect', 'excellent', 'positive', 'good'].indexOf(q) > -1 ? 'good' : 'average';
  }
  // The serves that can be judged: all but the balls in play without a quality; none at all when serves stayed in
  // play and not one says its quality (aces and faults alone would mislead).
  function gradedServes(events) {
    var inPlay = events.filter(function (e) {
      return outcome(e) === 'neutral';
    });
    if (
      inPlay.length &&
      !inPlay.some(function (e) {
        return serveGrade(e);
      })
    )
      return [];
    return events.filter(function (e) {
      return serveGrade(e) != null;
    });
  }
  // Serve figures (DOM-STATS-10): counts of each grade and the share of the serves that trouble the opponent,
  // (aces + good) / judged serves in percent, null without a judged serve.
  function serveTally(events) {
    var graded = gradedServes(events),
      of = function (list, grade) {
        return count(list, function (e) {
          return serveGrade(e) === grade;
        });
      },
      out = {
        n: events.length,
        aces: of(events, 'ace'),
        good: of(events, 'good'),
        average: of(events, 'average'),
        x: of(events, 'fault'),
        graded: graded.length,
      };
    out.ungraded = out.n - out.aces - out.good - out.average - out.x;
    out.value = graded.length ? ((of(graded, 'ace') + of(graded, 'good')) * 100) / graded.length : null;
    return out;
  }
  function hasIntermediate(source, events) {
    return (
      !!source.explicitContext ||
      events.some(function (e) {
        return outcome(e) === 'neutral';
      })
    );
  }
  // Skill efficiency (DOM-STATS-10): attack and block (✓ − ✕) / n (block only with intermediate contacts), reception:
  // good (grade 2) / n; serve: (aces + good) / judged serves; defence and set: not negative / n; other skills
  // (✓ − ✕) / n. Whole percent, null on an empty sample.
  function skillEfficiency(source, skill, events) {
    if (!events.length) return null;
    var pos = count(events, function (e) {
        return outcome(e) === 'positive';
      }),
      neg = count(events, function (e) {
        return outcome(e) === 'negative';
      });
    if (skill === 'block' && !hasIntermediate(source, events)) return null;
    if (skill === 'service') {
      var serves = serveTally(events).value;
      return serves == null ? null : Math.round(serves);
    }
    if (skill === 'reception')
      return Math.round(
        (count(events, function (e) {
          return receptionGrade(e) === 2;
        }) *
          100) /
          events.length
      );
    if (skill === 'defense' || skill === 'set') return Math.round(((events.length - neg) * 100) / events.length);
    return Math.round(((pos - neg) * 100) / events.length);
  }
  function gradeValue(value, rule) {
    return value >= rule[0] ? 'good' : value >= rule[1] ? 'watch' : 'difficulty';
  }
  function sampleOf(n, limits) {
    limits = limits || { insufficientMaximum: 4, lowSampleMaximum: 9 };
    return n <= limits.insufficientMaximum ? 'insufficient' : n <= limits.lowSampleMaximum ? 'low' : 'standard';
  }
  function deepFreeze(o) {
    if (o && typeof o === 'object' && !Object.isFrozen(o)) {
      Object.freeze(o);
      Object.keys(o).forEach(function (k) {
        deepFreeze(o[k]);
      });
    }
    return o;
  }

  // ------------------------------------------------------------------ roster, court and scope
  function roster(source) {
    return (source && source.match && source.match.team && source.match.team.roster) || [];
  }
  function playerOf(source, number) {
    var r = roster(source);
    for (var i = 0; i < r.length; i++) if (same(r[i].number, number)) return r[i];
    return { number: number, name: '', position: '' };
  }
  function allEvents(source) {
    return (source && source.events) || [];
  }
  function allRallies(source) {
    return (source && source.rallies) || [];
  }
  function currentSet(source) {
    return +((source && source.match && source.match.currentSet) || 1) || 1;
  }
  // Players on court during a rally, libero applied (same rule as Live court and the Rallye Matrix): zone -> number.
  function rallyCourt(source, r) {
    var R = root.VolleyRotation;
    if (R && R.onCourt && r.lineup) return R.onCourt(source.match || {}, r.lineup, { serving: r.serving });
    var out = {};
    (r.onCourt || []).forEach(function (n, i) {
      out[POS[i]] = n;
    });
    return out;
  }
  function onCourtIn(source, r, number) {
    var court = rallyCourt(source, r);
    return Object.keys(court).some(function (z) {
      return same(court[z], number);
    });
  }
  // Court at the current rally, as coach-core.js currentState (explicit context: last rally line-up, rotated after a
  // side-out won; capture v1: rotation engine replayed over the events of the set).
  function currentCourt(source) {
    var R = root.VolleyRotation,
      D = root.VolleyDomain,
      m = (source && source.match) || {},
      setNo = currentSet(source);
    if (!R || !D || source.empty) return {};
    try {
      if (source.explicitContext) {
        var list = allRallies(source).filter(function (r) {
            return r.set === setNo;
          }),
          last = list[list.length - 1],
          rot =
            last && last.lineup
              ? Object.assign({}, last.lineup)
              : Object.assign({}, (D.lineup.forSet(m, setNo) || {}).startingRotation || {}),
          serving = last ? (last.winner === 'team1' ? 'A' : 'B') : R.initialServing(m, setNo);
        if (last && last.phase === 'receive' && last.winner === 'team1') rot = D.court.rotate(rot);
        return R.onCourt(m, rot, { serving: serving });
      }
      var setEvents = allEvents(source).filter(function (e) {
          return (+e.set || 1) === setNo;
        }),
        state = R.trace(m, setEvents, setNo);
      return R.onCourt(m, state.rot, state);
    } catch (error) {
      return {};
    }
  }
  function scopeKey(scope) {
    scope = scope || { kind: 'match' };
    return scope.kind === 'set' ? 'set' + (+scope.set || 1) : scope.kind;
  }
  // Rallies and events of a scope: the set, the whole match, or the last 10 rallies of the match (DOM-STATS-08).
  function inScope(source, scope) {
    scope = scope || { kind: 'match' };
    var rallies = allRallies(source),
      events = allEvents(source);
    if (scope.kind === 'set') {
      var n = +scope.set || currentSet(source);
      return {
        rallies: rallies.filter(function (r) {
          return r.set === n;
        }),
        events: events.filter(function (e) {
          return (+e.set || 1) === n;
        }),
      };
    }
    if (scope.kind === 'last10') {
      var last = rallies.slice(-10),
        ids = [];
      last.forEach(function (r) {
        (r.actions || []).forEach(function (e) {
          ids.push(e);
        });
      });
      return { rallies: last, events: ids };
    }
    return { rallies: rallies, events: events };
  }

  // ------------------------------------------------------------------ « Distribution », « Réception », « Service »
  function rotationOf(r) {
    return +String(r.rotation || '').replace(/\D/g, '') || null;
  }
  // The attack that follows each set of the player, by the first ball of the possession: good reception, poor
  // reception, or transition (dig, free ball).
  function setFlow(rallies, number) {
    var groups = ['good', 'hard', 'transition'].map(function (id) {
        return { id: id, total: 0, kills: 0, errors: 0, byPlayer: {} };
      }),
      totals = {};
    rallies.forEach(function (r) {
      var list = r.actions || [],
        first = null;
      list.forEach(function (e, i) {
        if (!own(e)) return;
        if (e.action === 'reception' || e.action === 'defense' || e.action === 'freeball') first = e;
        if (e.action !== 'set' || !same(e.player, number)) return;
        var attack = null;
        for (var j = i + 1; j < list.length && !attack; j++)
          if (own(list[j]) && list[j].action === 'attack') attack = list[j];
        if (!attack) return;
        var g = groups[first && first.action === 'reception' ? (receptionGrade(first) === 2 ? 0 : 1) : 2],
          who = String(attack.player);
        g.total++;
        g.byPlayer[who] = (g.byPlayer[who] || 0) + 1;
        totals[who] = (totals[who] || 0) + 1;
        if (outcome(attack) === 'positive') g.kills++;
        else if (outcome(attack) === 'negative') g.errors++;
      });
    });
    return {
      players: Object.keys(totals).sort(function (a, b) {
        return totals[b] - totals[a] || a - b;
      }),
      totals: totals,
      groups: groups,
    };
  }
  // Counts (n, ✓, ✕) of one skill of the player, by a key of the rally.
  function tallyBy(rallies, number, action, keys, keyOf) {
    var out = keys.map(function (k) {
      return { key: k, n: 0, ok: 0, x: 0 };
    });
    rallies.forEach(function (r) {
      var row = out[keys.indexOf(keyOf(r))];
      if (!row) return;
      (r.actions || []).forEach(function (e) {
        if (!own(e) || e.action !== action || !same(e.player, number)) return;
        row.n++;
        var grade = action === 'reception' ? receptionGrade(e) : null;
        if (grade === 2 || (grade == null && outcome(e) === 'positive')) row.ok++;
        else if (grade === 0 || (grade == null && outcome(e) === 'negative')) row.x++;
      });
    });
    return out;
  }
  function receptionByRotation(rallies, number) {
    return tallyBy(rallies, number, 'reception', [1, 2, 3, 4, 5, 6], rotationOf);
  }
  // One serve tally per set of the period, `key` = the set.
  function serviceBySet(rallies, number) {
    var sets = [],
      served = {};
    rallies.forEach(function (r) {
      if (sets.indexOf(r.set) < 0) sets.push(r.set);
      served[r.set] = (served[r.set] || []).concat(
        (r.actions || []).filter(function (e) {
          return own(e) && e.action === 'service' && same(e.player, number);
        })
      );
    });
    return sets.map(function (set) {
      return Object.assign({ key: set }, serveTally(served[set]));
    });
  }

  // ------------------------------------------------------------------ identity
  function identity(source, number) {
    var p = playerOf(source, number),
      key = roleKey(p.position),
      court = currentCourt(source || {}),
      zone = null;
    POS.forEach(function (z) {
      if (zone == null && court[z] != null && same(court[z], number)) zone = +z.slice(1);
    });
    var presence = zone != null ? 'court' : p.present === false ? 'out' : key === 'libero' ? 'libero' : 'bench';
    return deepFreeze({
      number: p.number,
      name: p.name || '',
      role: ROLE_CODE[key] || null,
      roleKey: key,
      zone: zone,
      presence: presence,
    });
  }

  // ------------------------------------------------------------------ setter distribution (UI-COACH-DUEL-100)
  // Where a setter distributes: his sets that are followed by an attack of our team, counted by the hitter who attacks
  // next (the player and his role). A set with no attack after it (set error, dump) is not eligible.
  function distribution(source, number, scope) {
    source = source || {};
    scope = scope || { kind: 'set', set: currentSet(source) };
    var part = inScope(source, scope),
      byPlayer = {},
      total = 0;
    part.rallies.forEach(function (r) {
      var acts = r.actions || [];
      acts.forEach(function (e, i) {
        var next = acts[i + 1];
        if (!own(e) || e.action !== 'set' || !same(e.player, number)) return;
        if (!next || !own(next) || next.action !== 'attack') return;
        byPlayer[next.player] = (byPlayer[next.player] || 0) + 1;
        total++;
      });
    });
    var rows = Object.keys(byPlayer).map(function (n) {
        var id = identity(source, n);
        return {
          number: n,
          name: id.name,
          role: id.role,
          roleKey: id.roleKey,
          n: byPlayer[n],
          share: (byPlayer[n] * 100) / total,
        };
      }),
      roles = {};
    rows.forEach(function (x) {
      var k = x.role || '?';
      roles[k] = roles[k] || { role: x.role, roleKey: x.roleKey, n: 0, share: 0 };
      roles[k].n += x.n;
    });
    var byRole = Object.keys(roles).map(function (k) {
      roles[k].share = (roles[k].n * 100) / total;
      return roles[k];
    });
    function desc(a, b) {
      return b.n - a.n || String(a.number || a.role).localeCompare(String(b.number || b.role));
    }
    return deepFreeze({
      total: total,
      sample: total === 0 ? 'insufficient' : total < 10 ? 'low' : 'standard',
      byPlayer: rows.sort(desc),
      byRole: byRole.sort(desc),
    });
  }

  // ------------------------------------------------------------------ per-skill figures
  function lastFive(events) {
    return events.slice(-5).map(function (e) {
      return { result: outcome(e), action: e.action, id: e.id == null ? null : e.id };
    });
  }
  // Trend of a skill (decision of 2026-12-08): the mean of the 5 latest actions against the mean of all the actions
  // before them (at least 3), and an arrow only when the gap is larger than the noise expected for these numbers of
  // actions (one standard error of the difference, the spread of the player's own actions, never under 30 points).
  // A gap inside the noise is « stable »; without enough actions the trend is not known.
  function trendInfo(source, skill, events) {
    var c = cfg(),
      n = c.rollingWindow || 5,
      minBefore = c.trendMinBefore || 3,
      floor = c.trendNoiseFloor || 30,
      factor = c.trendNoiseFactor || 1;
    if (skill === 'set') events = gradedSets(events);
    if (skill === 'service') events = gradedServes(events);
    if (events.length < n + minBefore) return { known: false };
    if (skill === 'block' && !hasIntermediate(source, events)) return { known: false };
    var firstTouch = skill === 'reception' || skill === 'defense',
      values = events.map(function (e) {
        var o = outcome(e);
        if (skill === 'set') return o === 'positive' ? 100 : 0;
        if (skill === 'reception') return receptionGrade(e) === 2 ? 100 : 0;
        if (skill === 'service') return serveGrade(e) === 'ace' || serveGrade(e) === 'good' ? 100 : 0;
        if (firstTouch) return o === 'negative' ? 0 : 100;
        return o === 'positive' ? 100 : o === 'negative' ? -100 : 0;
      }),
      mean = function (a) {
        return (
          a.reduce(function (s, x) {
            return s + x;
          }, 0) / a.length
        );
      },
      recent = values.slice(-n),
      before = values.slice(0, -n),
      m = mean(values),
      spread = Math.max(
        floor,
        Math.sqrt(
          mean(
            values.map(function (x) {
              return (x - m) * (x - m);
            })
          )
        )
      ),
      noise = factor * spread * Math.sqrt(1 / recent.length + 1 / before.length),
      gap = mean(recent) - mean(before);
    return {
      known: true,
      gap: Math.round(gap),
      noise: Math.round(noise),
      trend: gap > noise ? 'up' : gap < -noise ? 'down' : 'stable',
    };
  }
  function skillTrend(source, skill, events) {
    var i = trendInfo(source, skill, events);
    return i.known ? i.trend : 'stable';
  }
  // True when the trend has enough history to be computed. `skillTrend` answers « stable » otherwise; the roster
  // (UI-COACH-ROSTER-61) needs to tell « Insuffisant » apart.
  function skillTrendKnown(source, skill, events) {
    return trendInfo(source, skill, events).known;
  }
  // Value plotted by the curve: the same measure as the indicator (good reception %, controlled defence %);
  // attack and block keep their efficiency, serve its effectiveness.
  function curveValue(source, skill, events) {
    if (!events.length) return null;
    if (skill === 'reception')
      return Math.round(
        (count(events, function (e) {
          return receptionGrade(e) === 2;
        }) *
          100) /
          events.length
      );
    if (skill === 'defense')
      return Math.round(
        (count(events, function (e) {
          return outcome(e) !== 'negative';
        }) *
          100) /
          events.length
      );
    return skillEfficiency(source, skill, events);
  }
  // Curve of one skill over the latest 12 rallies of the scope where the player used it (UI-COACH-LIVE-13), or null
  // with its reason.
  function curve(source, number, skill, rallies) {
    if (!source.explicitContext && !hasIntermediate(source, allEvents(source)))
      return { points: null, reason: 'NO_INTERMEDIATE_CONTACTS' };
    function mine(e) {
      return same(e.player, number) && e.action === skill;
    }
    var relevant = rallies.filter(function (r) {
        return (r.actions || []).some(mine);
      }),
      start = Math.max(0, relevant.length - 12),
      seen = [],
      points = [];
    relevant.slice(0, start).forEach(function (r) {
      r.actions.forEach(function (e) {
        if (mine(e)) seen.push(e);
      });
    });
    relevant.slice(start).forEach(function (r, i) {
      r.actions.forEach(function (e) {
        if (mine(e)) seen.push(e);
      });
      points.push({ x: i + 1, v: curveValue(source, skill, seen), rally: r.number || start + i + 1 });
    });
    if (
      !points.some(function (p) {
        return p.v != null;
      })
    )
      return { points: null, reason: 'NO_CONTACT' };
    return { points: points, reason: null };
  }
  // Raw ✓ / O / ✕ counts; reception counts its grades (✓ = grade 2, O = grade 1, ✕ = grade 0).
  function counts(skill, events) {
    if (skill === 'service') {
      var s = serveTally(events),
        better = s.aces + s.good;
      return { ok: better, o: s.n - better - s.x, x: s.x, n: s.n, aces: s.aces, good: s.good, graded: s.graded };
    }
    var ok = 0,
      x = 0;
    events.forEach(function (e) {
      var o = skill === 'reception' ? receptionGrade(e) : outcome(e);
      // A defence is successful when the ball stays in play (product owner, 2026-12-11): the capture records no point
      // on a defence, so only the faults count against it.
      if (skill === 'defense') {
        if (o === 'negative') x++;
        else ok++;
        return;
      }
      if (o === 2 || o === 'positive') ok++;
      else if (o === 0 || o === 'negative') x++;
    });
    return { ok: ok, o: events.length - ok - x, x: x, n: events.length };
  }
  function ruleFor(skill, key, n) {
    var T = thresholds(),
      rule = (T[skill] || {})[key] || null;
    if (skill === 'reception' && !rule && key === 'mb' && n) rule = (T.reception || {}).mbWhenReceiving || null;
    return rule;
  }
  // Sets the player was on court in over the rallies of the period (line-up of a rally with the libero, or an action
  // in it).
  function setsPlayed(source, number, rallies) {
    var sets = {};
    (rallies || allRallies(source)).forEach(function (r) {
      if (sets[r.set]) return;
      if (
        onCourtIn(source, r, number) ||
        (r.actions || []).some(function (e) {
          return same(e.player, number);
        })
      )
        sets[r.set] = true;
    });
    return Object.keys(sets).length;
  }

  // Performance of one skill against the NAIA rule of the position (DOM-THRESHOLDS): value, status, sample.
  function performance(source, skill, key, events, number, rallies) {
    var T = thresholds(),
      n = events.length,
      c = counts(skill, events),
      rule = ruleFor(skill, key, n),
      out = {
        rule: rule,
        counts: c,
        value: null,
        status: 'neutral',
        sample: n ? 'standard' : 'insufficient',
        warning: false,
      };
    if (skill === 'block') {
      // The block follows the period like every other indicator: the blocks and the sets of the period only.
      var played = setsPlayed(source, number, rallies),
        blocks = count(events, function (e) {
          return outcome(e) === 'positive';
        });
      out.blocks = blocks;
      out.sets = played;
      out.value = played ? blocks / played : null;
      out.sample = sampleOf(played, T.blockSets || { insufficientMaximum: 1, lowSampleMaximum: 2 });
      if (rule && out.value != null && out.sample !== 'insufficient') out.status = gradeValue(out.value, rule);
      return out;
    }
    out.sample = sampleOf(skill === 'service' ? c.graded : n, T.sample);
    if (!n) return out;
    if (skill === 'service') out.value = serveTally(events).value;
    else out.value = skill === 'attack' ? ((c.ok - c.x) * 100) / n : (c.ok * 100) / n;
    if (out.value == null) return out;
    if (skill === 'reception') {
      out.errorPct = Math.round((c.x * 100) / n);
    }
    if (!rule || out.sample === 'insufficient') return out;
    out.status = gradeValue(out.value, rule);
    if (skill === 'reception') {
      var errors = (c.x * 100) / n,
        limits = T.receptionError || { greenMaximum: 5, orangeMaximum: 10 };
      if (errors > limits.orangeMaximum) out.status = out.status === 'good' ? 'watch' : 'difficulty';
      else if (errors > limits.greenMaximum) out.warning = true;
    }
    return out;
  }

  // Attacks of a rally with their outcome, as js/coach-attack-model.js attacksOf: an attack « en jeu » directly
  // followed by a block point of A is blocked.
  function attacksOf(actions) {
    var out = [];
    (actions || []).forEach(function (e, i) {
      if (!own(e) || e.action !== 'attack') return;
      var next = actions[i + 1],
        o = outcome(e) === 'positive' ? 'KILL' : outcome(e) === 'negative' ? 'ERROR' : 'IN_PLAY';
      if (o === 'IN_PLAY' && next && next.player === 'A' && next.action === 'block' && outcome(next) === 'positive')
        o = 'BLOCKED';
      out.push({ event: e, player: String(e.player), outcome: o });
    });
    return out;
  }
  // Sets of the player followed, in the same rally, by an attack of our team (UI-COACH-COMPARE: eligible setting action).
  function eligibleSets(rallies, number) {
    var sets = [],
      attacks = [];
    rallies.forEach(function (r) {
      var acts = r.actions || [];
      acts.forEach(function (e, i) {
        if (!own(e) || e.action !== 'set' || !same(e.player, number)) return;
        for (var k = i + 1; k < acts.length; k++) {
          if (!own(acts[k])) break;
          if (acts[k].action === 'attack') {
            sets.push(e);
            attacks.push(acts[k]);
            break;
          }
        }
      });
    });
    return { sets: sets, attacks: attacks };
  }
  function share(rallies, number, source, test) {
    var team = 0,
      mine = 0;
    rallies.forEach(function (r) {
      if (!onCourtIn(source, r, number)) return;
      (r.actions || []).forEach(function (e) {
        if (!own(e) || !test(e)) return;
        team++;
        if (same(e.player, number)) mine++;
      });
    });
    return { mine: mine, team: team, value: pct(mine, team) };
  }

  // Curves of the involvement (two, product owner 2026-12-09), accumulated rally after rally over the latest 12 rallies
  // of the scope where his team attacked while he was on court: `points` is the share of the FIRST attacks of the team
  // (first intention: after the reception, the set and the first attack of the rally), `second` the share of ALL its
  // attacks (the long rallies, the balls he gets later).
  function involvementCurve(rallies, number, source) {
    var first = { mine: 0, team: 0 },
      all = { mine: 0, team: 0 },
      rows = [];
    rallies.forEach(function (r) {
      if (!onCourtIn(source, r, number)) return;
      var attacks = (r.actions || []).filter(function (e) {
        return own(e) && e.action === 'attack';
      });
      if (!attacks.length) return;
      first.team++;
      if (same(attacks[0].player, number)) first.mine++;
      attacks.forEach(function (e) {
        all.team++;
        if (same(e.player, number)) all.mine++;
      });
      rows.push({
        f: Math.round((first.mine * 100) / first.team),
        a: Math.round((all.mine * 100) / all.team),
        rally: r.number,
      });
    });
    rows = rows.slice(-12);
    if (!rows.length) return { points: null, reason: 'NO_CONTACT' };
    return {
      points: rows.map(function (p, i) {
        return { x: i + 1, v: p.f, rally: p.rally || i + 1 };
      }),
      second: rows.map(function (p, i) {
        return { x: i + 1, v: p.a, rally: p.rally || i + 1 };
      }),
      reason: null,
    };
  }

  // One indicator of the catalogue: { metricId, kind, unit, value, status, sample, counts, trend, lastFive, curve,
  // offered, reason }. A value that is not available is null with a reason, never 0 (-19).
  function metricFigures(ctx, metricId) {
    var def = METRICS[metricId],
      source = ctx.source,
      key = ctx.key,
      number = ctx.number,
      skill = def.skill,
      events = ctx.skills[skill] || [],
      out = {
        metricId: metricId,
        kind: def.kind,
        unit: def.unit,
        signed: !!def.signed,
        offered: offered(ROLE_CODE[key]).indexOf(metricId) >= 0,
        value: null,
        status: 'neutral',
        sample: sampleOf(events.length, thresholds().sample),
        counts: counts(skill, events),
        trend: null,
        trendKnown: false,
        lastFive: lastFive(events),
        curve: null,
        reason: null,
      };
    if (
      ['attackEfficiency', 'receptionQuality', 'defenceQuality', 'serveEffectiveness', 'blockImpact'].indexOf(
        metricId
      ) >= 0
    ) {
      var perf = performance(source, skill, key, events, number, ctx.rallies);
      out.value = perf.value;
      out.status = perf.status;
      out.sample = perf.sample;
      out.rule = perf.rule;
      out.warning = perf.warning;
      if (skill === 'reception') {
        out.errorPct = perf.errorPct == null ? null : perf.errorPct;
      }
      if (skill === 'block') {
        out.blocks = perf.blocks;
        out.sets = perf.sets;
        out.blockEfficiency = skillEfficiency(source, 'block', events);
        // The block curve is the secondary block efficiency, coloured on its own limits (DOM-THRESHOLDS-13).
        out.curveStatus =
          out.blockEfficiency == null || events.length <= 4
            ? 'neutral'
            : gradeValue(out.blockEfficiency, thresholds().blockEfficiencyCurve || [20, 10]);
      }
      out.trend = skillTrend(source, skill, events);
      out.trendKnown = skillTrendKnown(source, skill, events);
      out.curve = curve(source, number, skill, ctx.rallies);
    } else if (metricId === 'setQuality') {
      var el = eligibleSets(ctx.rallies, number),
        graded = gradedSets(el.sets),
        c = counts('set', graded);
      out.counts = c;
      out.lastFive = lastFive(graded);
      out.sample = sampleOf(c.n, thresholds().sample);
      // Share of the sets recorded perfect or positive, NA when none says its quality.
      out.value = c.n ? (c.ok * 100) / c.n : null;
      out.trend = skillTrend(source, 'set', el.sets);
      out.trendKnown = skillTrendKnown(source, 'set', el.sets);
    } else if (metricId === 'attackOnSets') {
      var after = eligibleSets(ctx.rallies, number).attacks,
        ca = counts('attack', after);
      out.counts = ca;
      out.lastFive = lastFive(after);
      out.sample = sampleOf(ca.n, thresholds().sample);
      out.value = ca.n ? ((ca.ok - ca.x) * 100) / ca.n : null;
      out.trend = skillTrend(source, 'attack', after);
      out.trendKnown = skillTrendKnown(source, 'attack', after);
    } else if (metricId === 'attackInvolvement') {
      var sa = share(ctx.rallies, number, source, function (e) {
        return e.action === 'attack';
      });
      out.value = sa.value;
      out.counts = { mine: sa.mine, team: sa.team, n: sa.team };
      out.sample = sampleOf(sa.mine, thresholds().sample);
      out.lastFive = [];
      out.curve = involvementCurve(ctx.rallies, number, source);
    }
    // Evaluated: offered for the position (tiers of -106), or carrying a rule of DOM-THRESHOLDS for it (a middle
    // blocker who receives is evaluated with the setter benchmark). Not evaluated: « N/A », grey, never red
    // (DOM-THRESHOLDS-11, -103); the curve keeps its own reason.
    out.evaluated = out.offered || !!out.rule;
    if (out.value == null) out.reason = out.counts.n ? 'NOT_AVAILABLE' : 'NO_ACTION';
    if (!out.evaluated && out.reason == null) out.reason = 'NOT_EVALUATED';
    if (!out.evaluated) out.status = 'neutral';
    if (out.curveStatus == null) out.curveStatus = out.status;
    return out;
  }

  // ------------------------------------------------------------------ player status (DOM-STATS-12)
  function mainSkillFor(key, skills) {
    if (key === 'setter') return 'set';
    if (key === 'libero') return skills.reception.length ? 'reception' : 'defense';
    return 'attack';
  }
  function playerStatus(source, key, skills, main, errors) {
    var C = cfg(),
      mainEvents = skills[main] || [],
      eff = skillEfficiency(source, main, mainEvents),
      windowSize = C.rollingWindow || 5,
      rolling = mainEvents.slice(-windowSize),
      rollingEff = skillEfficiency(source, main, rolling),
      errorStreak = 0;
    for (var i = mainEvents.length - 1; i >= 0 && outcome(mainEvents[i]) === 'negative'; i--) errorStreak++;
    var lastTwo = mainEvents.slice(-2),
      lastTwoPositive =
        lastTwo.length === 2 &&
        lastTwo.every(function (e) {
          return outcome(e) === 'positive';
        }),
      drop = eff == null || rollingEff == null ? 0 : eff - rollingEff,
      d = (C.status || {}).difficulty || {},
      w = (C.status || {}).watch || {},
      minimum = C.minimumSample || 3,
      status = 'good',
      naia = main === 'attack' ? (thresholds().attack || {})[key] : null,
      difficultyEff = naia ? naia[1] : d.efficiencyBelow || 15,
      watchEff = naia ? naia[0] : w.efficiencyBelow || 30,
      negRolling = count(rolling, function (e) {
        return outcome(e) === 'negative';
      });
    if (mainEvents.length >= minimum) {
      if (
        errorStreak >= (d.errorStreak || 3) ||
        (mainEvents.length >= (d.efficiencyMinimumAttempts || 6) && eff != null && eff < difficultyEff) ||
        (errors >= (d.errors || 4) && eff != null && eff < (d.errorsEfficiencyBelow || 25)) ||
        drop >= (d.rollingDrop || 30)
      )
        status = 'difficulty';
      else if (
        errorStreak >= (w.errorStreak || 2) ||
        (mainEvents.length >= (w.efficiencyMinimumAttempts || 5) && eff != null && eff < watchEff) ||
        (main === 'reception' &&
          rolling.length &&
          Math.round((negRolling * 100) / rolling.length) >= (w.receptionPoorRate || 40)) ||
        drop >= (w.rollingDrop || 15)
      )
        status = 'watch';
    }
    if (status !== 'good' && lastTwoPositive && rollingEff != null && rollingEff >= watchEff) status = 'good';
    var previousEff = skillEfficiency(source, main, mainEvents.slice(-(windowSize * 2), -windowSize)),
      delta = rollingEff == null || previousEff == null ? 0 : rollingEff - previousEff,
      limit = (C.status || {}).trendDelta || 10,
      trend = delta >= limit ? 'up' : delta <= -limit ? 'down' : 'stable',
      alert = null,
      serveTwo = (skills.service || []).slice(-2);
    if (errorStreak >= 3) alert = { code: 'errorStreak', n: errorStreak };
    else if (main === 'set' && negRolling >= 2) alert = { code: 'settingErrors', n: negRolling };
    else if (main === 'reception' && status !== 'good') alert = { code: 'receptionUnstable' };
    else if (main === 'attack' && eff != null && status !== 'good') alert = { code: 'attackEff', eff: eff };
    else if (
      serveTwo.length === 2 &&
      serveTwo.every(function (e) {
        return outcome(e) === 'negative';
      })
    )
      alert = { code: 'serveErrors2' };
    // « Bon » is shown green only with enough actions of the main skill (DOM-THRESHOLDS sample, -38).
    var enough = mainEvents.length > ((thresholds().sample || {}).insufficientMaximum || 4),
      // The indicator a problem is about (product owner, 2026-12-06): the indicator of the alert, else the main
      // indicator of the player; null when the status is good. The card colours it in the status colour.
      ALERT_METRIC = {
        attackEff: 'attackEfficiency',
        receptionUnstable: 'receptionQuality',
        settingErrors: 'attackOnSets',
        serveErrors2: 'serveEffectiveness',
      },
      MAIN_METRIC = {
        attack: 'attackEfficiency',
        set: 'attackOnSets',
        reception: 'receptionQuality',
        defense: 'defenceQuality',
      },
      cause = status === 'good' ? null : (alert && ALERT_METRIC[alert.code]) || MAIN_METRIC[main] || null;
    return {
      mainMetric: MAIN_METRIC[main] || null,
      causeMetric: cause,
      status: status,
      shownStatus: status === 'good' && !enough ? 'neutral' : status,
      trend: trend,
      eff: eff,
      effDerived: main === 'reception' || main === 'defense',
      rollingEff: rollingEff,
      errorStreak: errorStreak,
      alert: alert,
    };
  }

  // One judgement of a player (product owner, 2026-12-10): when the main indicator has a rule of DOM-THRESHOLDS, the
  // card takes the status of its tile; a streak of 3 errors, named on the card, still reads « difficulty ». Without a
  // rule (setting), the status of form above is kept.
  function harmonized(st, main) {
    if (!main || !main.rule || ['good', 'watch', 'difficulty'].indexOf(main.status) < 0) return st;
    var streak = st.alert && st.alert.code === 'errorStreak',
      status = streak ? 'difficulty' : main.status,
      alert = st.alert;
    if (status === 'good' && alert && (alert.code === 'attackEff' || alert.code === 'receptionUnstable')) alert = null;
    if (!alert && status !== 'good')
      alert =
        st.mainMetric === 'attackEfficiency'
          ? { code: 'attackEff', eff: st.eff }
          : st.mainMetric === 'receptionQuality'
            ? { code: 'receptionUnstable' }
            : null;
    return Object.assign({}, st, {
      status: status,
      shownStatus: status === 'good' && st.shownStatus === 'neutral' ? 'neutral' : status,
      alert: alert,
      causeMetric: status === 'good' ? null : st.causeMetric || st.mainMetric,
    });
  }

  // ------------------------------------------------------------------ rallies, sets, substitutions, attack share
  // State of the player in one rally (UI-COACH-MATRIX-04): off, idle (on court, no touch), point, fault, touch.
  function rallyState(source, r, number) {
    var mine = (r.actions || []).filter(function (e) {
      return own(e) && same(e.player, number);
    });
    if (!mine.length) return onCourtIn(source, r, number) ? 'idle' : 'off';
    if (
      mine.some(function (e) {
        return outcome(e) === 'positive' && POINT_ACTIONS.indexOf(e.action) >= 0;
      })
    )
      return 'point';
    if (
      mine.some(function (e) {
        return outcome(e) === 'negative';
      })
    )
      return 'fault';
    return 'touch';
  }
  // State of the player in a rally on the chart « Impact » (UI-PLAYER-CARD-142, product owner 2026-12-06): point and
  // fault as in the matrix; « attack » when he attacked without finishing the point (an attack « continue », blocked
  // included); nothing for a rally where he only received, defended or set.
  function impactState(source, r, number) {
    var state = rallyState(source, r, number);
    if (state === 'point' || state === 'fault') return state;
    return (r.actions || []).some(function (e) {
      return own(e) && same(e.player, number) && e.action === 'attack' && outcome(e) === 'neutral';
    })
      ? 'attack'
      : null;
  }
  function perSet(source, number) {
    var sets = {},
      format = (source && source.match && source.match.format) || {},
      deciding = format.setsToWin === 2 ? 3 : 5;
    allEvents(source).forEach(function (e) {
      var s = +e.set || 1;
      sets[s] = sets[s] || { set: s, actions: 0, points: 0, errors: 0 };
      if (!own(e) || !same(e.player, number)) return;
      sets[s].actions++;
      if (outcome(e) === 'positive' && POINT_ACTIONS.indexOf(e.action) >= 0) sets[s].points++;
      if (outcome(e) === 'negative') sets[s].errors++;
    });
    // Money time (UI-PLAYER-CARD-164): the last 5 points of the set, i.e. the rallies played once a team has reached 20
    // (10 in the deciding set: set 5, or set 3 in a best-of-3 match); the points and the errors of the player in them are counted apart.
    (source.rallies || []).forEach(function (r) {
      var s = +r.set || 1,
        x = sets[s];
      if (!x) return;
      if (x.moneyTime) {
        (r.actions || []).forEach(function (e) {
          if (!own(e) || !same(e.player, number)) return;
          if (outcome(e) === 'positive' && POINT_ACTIONS.indexOf(e.action) >= 0) x.moneyPoints++;
          if (outcome(e) === 'negative') x.moneyErrors++;
        });
      }
      if (!x.moneyTime && Math.max(+r.scoreA || 0, +r.scoreB || 0) >= (s === deciding ? 15 : 25) - 5) {
        x.moneyTime = true;
        x.moneyPoints = 0;
        x.moneyErrors = 0;
      }
    });
    return Object.keys(sets)
      .map(Number)
      .sort(function (a, b) {
        return a - b;
      })
      .map(function (s) {
        return sets[s];
      });
  }
  // Evolution of an indicator over a period (UI-PLAYER-CARD-165): one point per rally where the player used the skill,
  // the value accumulated from the first rally of the period (a set, the whole match, or the last 10 rallies, `scope`),
  // its status colour at that point, and every action of the skill with its result. The involvement has two series
  // (first attacks, all attacks); the block is a number of blocks per set.
  // { total, marks: [{ i, set, a, b }], series: [{ i, n, v, s }], second, actions: [{ i, result, action }], rule,
  //   unit, reason }
  function evolution(source, number, metricId, scope) {
    var def = METRICS[metricId],
      rallies = (source && source.rallies) || [];
    if (scope && scope.kind === 'set')
      rallies = rallies.filter(function (r) {
        return (+r.set || 1) === scope.set;
      });
    else if (scope && scope.kind === 'last10') rallies = rallies.slice(-10);
    if (!def || !rallies.length) return null;
    var key = identity(source, number).roleKey,
      T = thresholds(),
      skill = def.skill,
      marks = rallies.map(function (r, i) {
        return { i: i + 1, set: +r.set || 1, a: +r.scoreA || 0, b: +r.scoreB || 0 };
      }),
      out = {
        total: rallies.length,
        marks: marks,
        series: [],
        second: null,
        actions: [],
        rule: metricId === 'attackInvolvement' ? null : ruleFor(skill, key, 1),
        unit: def.unit,
        reason: null,
      };
    function statusOf(v, n, limits) {
      var rule = ruleFor(skill, key, n);
      if (!rule || sampleOf(n, limits || T.sample) === 'insufficient') return 'neutral';
      return gradeValue(v, rule);
    }
    function mineOf(r) {
      return (r.actions || []).filter(function (e) {
        return same(e.player, number) && e.action === skill;
      });
    }
    function listActions(i, events) {
      events.forEach(function (e) {
        out.actions.push({ i: i, result: outcome(e), action: e.action });
      });
    }
    if (metricId === 'attackInvolvement') {
      var first = { mine: 0, team: 0 },
        all = { mine: 0, team: 0 };
      out.second = [];
      rallies.forEach(function (r, i) {
        if (!onCourtIn(source, r, number)) return;
        var attacks = (r.actions || []).filter(function (e) {
          return own(e) && e.action === 'attack';
        });
        if (!attacks.length) return;
        first.team++;
        if (same(attacks[0].player, number)) first.mine++;
        attacks.forEach(function (e) {
          all.team++;
          if (same(e.player, number)) all.mine++;
        });
        listActions(i + 1, mineOf(r));
        out.series.push({ i: i + 1, n: first.team, v: Math.round((first.mine * 100) / first.team), s: 'neutral' });
        out.second.push({ i: i + 1, n: all.team, v: Math.round((all.mine * 100) / all.team), s: 'neutral' });
      });
      return out;
    }
    if (skill !== 'block' && !source.explicitContext && !hasIntermediate(source, allEvents(source))) {
      out.reason = 'NO_INTERMEDIATE_CONTACTS';
      return out;
    }
    if (skill === 'block') {
      var blocks = 0,
        played = {};
      rallies.forEach(function (r, i) {
        var mine = mineOf(r);
        if (!onCourtIn(source, r, number) && !mine.length) return;
        played[+r.set || 1] = true;
        mine.forEach(function (e) {
          if (outcome(e) === 'positive') blocks++;
        });
        listActions(i + 1, mine);
        var sets = Object.keys(played).length;
        out.series.push({
          i: i + 1,
          n: sets,
          v: blocks / sets,
          s: statusOf(blocks / sets, sets, T.blockSets || { insufficientMaximum: 1, lowSampleMaximum: 2 }),
        });
      });
      if (!out.actions.length) out.reason = 'NO_CONTACT';
      return out;
    }
    var seen = [];
    rallies.forEach(function (r, i) {
      var mine = mineOf(r);
      if (!mine.length) return;
      seen = seen.concat(mine);
      listActions(i + 1, mine);
      var v = curveValue(source, skill, seen);
      if (v != null) out.series.push({ i: i + 1, n: seen.length, v: v, s: statusOf(v, seen.length) });
    });
    if (!out.series.length) out.reason = 'NO_CONTACT';
    return out;
  }
  function substitutions(source, number) {
    var subs = (source.match && source.match.subs) || [],
      events = allEvents(source);
    return subs
      .filter(function (s) {
        return same(s.in, number) || same(s.out, number);
      })
      .map(function (s) {
        var e = events.filter(function (x) {
          return x.action === 'substitution' && s.eventId != null && x.id === s.eventId;
        })[0];
        return {
          set: s.set,
          rally: s.rally == null ? null : s.rally,
          in: s.in,
          out: s.out,
          entered: same(s.in, number),
          libero: !!s.libero,
          scoreA: e ? +e.scoreA || 0 : null,
          scoreB: e ? +e.scoreB || 0 : null,
        };
      });
  }
  // Rotation, phase and set rows of the attack (UI-COACH-OPP), through VolleyAttackShare when it is loaded.
  function attackShare(source, rallies, number) {
    var A = root.VolleyAttackShare;
    if (!A || !A.build || !A.attacksOf) return null;
    var perSetCount = {};
    try {
      return A.build({
        playerId: String(number),
        rallies: rallies.map(function (r) {
          perSetCount[r.set] = (perSetCount[r.set] || 0) + 1;
          return {
            set: r.set,
            number: perSetCount[r.set],
            rotation: +(String(r.rotation || '').replace(/\D/g, '') || 0) || null,
            onCourt: (r.onCourt || []).map(String),
            scoreUs: r.scoreA,
            scoreOpp: r.scoreB,
            attacks: A.attacksOf(r.actions, r.serving === 'B'),
          };
        }),
      });
    } catch (error) {
      return null;
    }
  }

  // ------------------------------------------------------------------ « Où il marque » (-153, product rule)
  // The capture does not record where an attack is hit; the zone is inferred from the player's zone at the start of
  // the rally (product owner, 2026-12-05), for the attacks only (never the serves), for an OH, an OPP or an MB:
  //   OPP: zone 4 → 4; zone 2 or 3 → 2; zone 5, 6 or 1 → 1 (back-row attack).
  //   OH:  zone 3 or 4 → 4; zone 2 → 2; zone 5, 6 or 1 → 6 (pipe).
  //   MB:  always zone 3 (quick attack at the net; product owner, 2026-12-10).
  var ATTACK_ZONE = {
    opp: { 1: 1, 2: 2, 3: 2, 4: 4, 5: 1, 6: 1 },
    oh: { 1: 6, 2: 2, 3: 4, 4: 4, 5: 6, 6: 6 },
    mb: { 1: 3, 2: 3, 3: 3, 4: 3, 5: 3, 6: 3 },
  };
  function zoneAt(source, r, number) {
    var court = rallyCourt(source, r),
      zone = null;
    Object.keys(court).forEach(function (z) {
      if (zone == null && same(court[z], number)) zone = +String(z).replace(/\D/g, '');
    });
    return zone;
  }
  // Attacks of the player by inferred zone: attempts, kills, errors, blocked, in play (the point not finished), net
  // efficiency (%) and sample; null
  // for a position without a rule. `unknown`: attacks whose zone at the start of the rally is not known.
  function attackZones(source, rallies, number, key) {
    var rule = ATTACK_ZONE[key];
    if (!rule) return null;
    // `allowed`: the zones the rule can give (OPP 1, 2, 4; OH 2, 4, 6; MB 3); the others are greyed on the court (-153).
    var out = { inferred: true, unknown: 0, allowed: [] };
    Object.keys(rule).forEach(function (z) {
      if (out.allowed.indexOf(rule[z]) < 0) out.allowed.push(rule[z]);
    });
    out.allowed.sort();
    [1, 2, 3, 4, 5, 6].forEach(function (z) {
      out['z' + z] = {
        attempts: 0,
        kills: 0,
        errors: 0,
        blocked: 0,
        inPlay: 0,
        netEfficiency: null,
        sample: 'insufficient',
      };
    });
    rallies.forEach(function (r) {
      var mine = attacksOf(r.actions).filter(function (a) {
        return same(a.player, number);
      });
      if (!mine.length) return;
      var at = zoneAt(source, r, number),
        target = at ? rule[at] : null;
      mine.forEach(function (a) {
        if (!target) {
          out.unknown++;
          return;
        }
        var x = out['z' + target];
        x.attempts++;
        if (a.outcome === 'KILL') x.kills++;
        else if (a.outcome === 'ERROR') x.errors++;
        else if (a.outcome === 'BLOCKED') x.blocked++;
        else x.inPlay++;
      });
    });
    [1, 2, 3, 4, 5, 6].forEach(function (z) {
      var x = out['z' + z];
      x.netEfficiency = x.attempts ? ((x.kills - x.errors - x.blocked) * 100) / x.attempts : null;
      x.sample = x.attempts < 3 ? 'insufficient' : sampleOf(x.attempts, thresholds().sample);
    });
    return out;
  }

  // ------------------------------------------------------------------ efficiency bands of « Impact par rotation »
  // Four colours on the attack limits of the position (NAIA MEN — DEFAULT, DOM-THRESHOLDS), product owner 2026-12-06:
  // « good » green from the green limit, « fair » yellow from the orange limit, « watch » orange from 0 %, « bad » red
  // below 0 %; null without a rule for the position or a value.
  function efficiencyBand(position, pct) {
    var rule = (thresholds().attack || {})[roleKey(position)];
    if (!rule || pct == null || isNaN(pct)) return null;
    return pct >= rule[0] ? 'good' : pct >= rule[1] ? 'fair' : 'bad';
  }

  // ------------------------------------------------------------------ « Attaque sous pression » (-154, product rule)
  // Side-out attacks of the player (the first attack of the team in a rally where the opponent served), grouped by
  // the reception before them (receptionGrade): good (2), or poor (1); a lost reception (0) ends the rally.
  // Each group: n, point, in play, fault or blocked, net efficiency (%) and sample. Null when the source records no
  // reception at all.
  function attackPressure(source, rallies, number) {
    var any = allEvents(source).some(function (e) {
      return own(e) && e.action === 'reception';
    });
    if (!any) return null;
    function group() {
      return { n: 0, point: 0, inPlay: 0, faultOrBlocked: 0, netEfficiency: null, sample: 'insufficient' };
    }
    var out = { graded: true, good: group(), difficult: group(), unknown: 0 };
    rallies.forEach(function (r) {
      if (r.serving !== 'B') return;
      var acts = r.actions || [],
        first = attacksOf(acts)[0];
      if (!first || !same(first.player, number)) return;
      var at = acts.indexOf(first.event),
        reception = null;
      for (var i = 0; i < at; i++)
        if (own(acts[i]) && acts[i].action === 'reception') {
          reception = acts[i];
          break;
        }
      if (!reception) {
        out.unknown++;
        return;
      }
      var g = receptionGrade(reception) === 2 ? out.good : out.difficult;
      g.n++;
      if (first.outcome === 'KILL') g.point++;
      else if (first.outcome === 'IN_PLAY') g.inPlay++;
      else g.faultOrBlocked++;
    });
    [out.good, out.difficult].forEach(function (g) {
      g.netEfficiency = g.n ? ((g.point - g.faultOrBlocked) * 100) / g.n : null;
      g.sample = g.n < 3 ? 'insufficient' : sampleOf(g.n, thresholds().sample);
    });
    return out;
  }

  // ------------------------------------------------------------------ stats (memoised per source, number, scope)
  var cache = typeof WeakMap === 'function' ? new WeakMap() : null;
  function memo(source) {
    if (!cache || !source || typeof source !== 'object') return null;
    var stamp = allEvents(source).length + ':' + allRallies(source).length,
      entry = cache.get(source);
    if (!entry || entry.stamp !== stamp) {
      entry = { stamp: stamp, values: {} };
      cache.set(source, entry);
    }
    return entry.values;
  }
  function stats(source, number, scope) {
    source = source || {};
    scope = scope || { kind: 'set', set: currentSet(source) };
    var values = memo(source),
      key = String(number) + '|' + scopeKey(scope);
    if (values && values[key]) return values[key];
    var p = playerOf(source, number),
      role = roleKey(p.position),
      part = inScope(source, scope),
      events = part.events.filter(function (e) {
        return own(e) && same(e.player, number);
      }),
      skills = {};
    SKILLS.forEach(function (s) {
      skills[s] = events.filter(function (e) {
        return e.action === s;
      });
    });
    var points = count(events, function (e) {
        return outcome(e) === 'positive' && POINT_ACTIONS.indexOf(e.action) >= 0;
      }),
      errors = count(events, function (e) {
        return outcome(e) === 'negative';
      }),
      main = mainSkillFor(role, skills),
      st = playerStatus(source, role, skills, main, errors),
      ctx = { source: source, key: role, number: number, skills: skills, rallies: part.rallies },
      metrics = {};
    METRIC_ORDER.forEach(function (id) {
      metrics[id] = metricFigures(ctx, id);
    });
    st = harmonized(st, metrics[st.mainMetric]);
    var attackList = [];
    part.rallies.forEach(function (r) {
      attacksOf(r.actions).forEach(function (a) {
        if (same(a.player, number)) attackList.push(a);
      });
    });
    var atk = counts('attack', skills.attack),
      blocked = count(attackList, function (a) {
        return a.outcome === 'BLOCKED';
      }),
      reasons = {},
      shareModel = attackShare(source, part.rallies, number),
      result = {
        number: p.number,
        role: ROLE_CODE[role] || null,
        roleKey: role,
        scope: scopeKey(scope),
        actions: events.length,
        points: points,
        errors: errors,
        delta: points - errors,
        mainSkill: main,
        status: st.status,
        shownStatus: st.shownStatus,
        trend: st.trend,
        eff: st.eff,
        effDerived: st.effDerived,
        rollingEff: st.rollingEff,
        errorStreak: st.errorStreak,
        alert: st.alert,
        mainMetric: st.mainMetric,
        causeMetric: st.causeMetric,
        rallyCount: count(part.rallies, function (r) {
          return (r.actions || []).some(function (e) {
            return same(e.player, number);
          });
        }),
        attack: {
          attempts: atk.n,
          kills: atk.ok,
          errors: atk.x,
          blocked: blocked,
          efficiency: metrics.attackEfficiency.value,
          netEfficiency: atk.n ? ((atk.ok - atk.x - blocked) * 100) / atk.n : null,
          sample: metrics.attackEfficiency.sample,
          status: metrics.attackEfficiency.status,
          trend: metrics.attackEfficiency.trend,
          lastFive: metrics.attackEfficiency.lastFive,
          curve: metrics.attackEfficiency.curve,
        },
        block: {
          blocks: metrics.blockImpact.blocks,
          sets: metrics.blockImpact.sets,
          perSet: metrics.blockImpact.value,
          efficiency: metrics.blockImpact.blockEfficiency,
          sample: metrics.blockImpact.sample,
          status: metrics.blockImpact.status,
          trend: metrics.blockImpact.trend,
          lastFive: metrics.blockImpact.lastFive,
          curve: metrics.blockImpact.curve,
        },
        reception: {
          total: metrics.receptionQuality.counts.n,
          perfect: metrics.receptionQuality.counts.ok,
          errors: metrics.receptionQuality.counts.x,
          quality: metrics.receptionQuality.value,
          errorPct: metrics.receptionQuality.errorPct == null ? null : metrics.receptionQuality.errorPct,
          sample: metrics.receptionQuality.sample,
          status: metrics.receptionQuality.status,
          trend: metrics.receptionQuality.trend,
          lastFive: metrics.receptionQuality.lastFive,
          curve: metrics.receptionQuality.curve,
        },
        serve: {
          total: metrics.serveEffectiveness.counts.n,
          aces: metrics.serveEffectiveness.counts.aces,
          good: metrics.serveEffectiveness.counts.good,
          errors: metrics.serveEffectiveness.counts.x,
          effectiveness: metrics.serveEffectiveness.value,
          sample: metrics.serveEffectiveness.sample,
          trend: metrics.serveEffectiveness.trend,
          lastFive: metrics.serveEffectiveness.lastFive,
        },
        defence: {
          total: metrics.defenceQuality.counts.n,
          good: metrics.defenceQuality.counts.ok,
          errors: metrics.defenceQuality.counts.x,
          quality: metrics.defenceQuality.value,
          sample: metrics.defenceQuality.sample,
          status: metrics.defenceQuality.status,
          trend: metrics.defenceQuality.trend,
          lastFive: metrics.defenceQuality.lastFive,
          curve: metrics.defenceQuality.curve,
        },
        metrics: metrics,
        perSet: perSet(source, number),
        rallies: part.rallies.map(function (r) {
          return {
            set: r.set,
            number: r.number == null ? null : r.number,
            scoreA: +r.scoreA || 0,
            scoreB: +r.scoreB || 0,
            winner: r.winner || null,
            state: rallyState(source, r, number),
            impact: impactState(source, r, number),
          };
        }),
        lastAttacks: attackList.slice(-5).map(function (a) {
          return { outcome: a.outcome, set: +a.event.set || 1, id: a.event.id == null ? null : a.event.id };
        }),
        substitutions: substitutions(source, number),
        perRotation: shareModel ? shareModel.byRotation : null,
        perPhase: shareModel ? shareModel.byPhase : null,
        attackShare: shareModel,
        // Zones inferred from the rotation (OH, OPP, MB); the capture does not record the reception before an attack (O12).
        setFlow: setFlow(part.rallies, number),
        receptionRotation: receptionByRotation(part.rallies, number),
        serviceSets: serviceBySet(part.rallies, number),
        zones: attackZones(source, part.rallies, number, role),
        pressure: attackPressure(source, part.rallies, number),
        reasons: reasons,
      };
    if (!result.zones) reasons.zones = ATTACK_ZONE[role] ? 'NO_ZONES' : 'NOT_FOR_POSITION';
    if (!result.pressure) reasons.pressure = 'NO_RECEPTION_LINK';
    if (!shareModel) {
      reasons.perRotation = 'NO_ATTACK_MODEL';
      reasons.perPhase = 'NO_ATTACK_MODEL';
    }
    METRIC_ORDER.forEach(function (id) {
      if (metrics[id].reason) reasons[id] = metrics[id].reason;
      if (metrics[id].curve && metrics[id].curve.reason) reasons[id + 'Curve'] = metrics[id].curve.reason;
    });
    deepFreeze(result);
    if (values) values[key] = result;
    return result;
  }

  // ------------------------------------------------------------------ the team, or one of its positions
  // The figures of every player of `role` (null: the whole team) added up for the period: no figure of one player comes
  // out. A share is a share of all the team attacks of the period.
  function group(source, role, scope) {
    source = source || {};
    var empty = function () {
        return { attempts: 0, kills: 0, errors: 0, blocked: 0 };
      },
      add = function (to, from) {
        ['attempts', 'kills', 'errors', 'blocked'].forEach(function (k) {
          to[k] += (from && from[k]) || 0;
        });
      },
      six = [1, 2, 3, 4, 5, 6],
      out = {
        attack: empty(),
        team: empty(),
        blocks: 0,
        rotations: six.map(function () {
          return { mine: empty(), team: empty() };
        }),
        phases: { sideOut: { mine: empty(), team: empty() }, transition: { mine: empty(), team: empty() } },
        byPosition: {},
        zones: null,
        reception: { n: 0, ok: 0 },
        defence: { n: 0, ok: 0 },
        receptionRotation: six.map(function (r) {
          return { key: r, n: 0, ok: 0, x: 0 };
        }),
        distribution: ['good', 'hard', 'transition'].map(function (id) {
          return { id: id, total: 0, kills: 0, errors: 0, byPosition: {} };
        }),
      },
      positions = {};
    roster(source).forEach(function (p) {
      positions[String(p.number)] = roleKey(p.position);
    });
    roster(source).forEach(function (p) {
      if (p.number == null || p.number === '') return;
      var s = stats(source, p.number, scope),
        key = roleKey(p.position),
        mine = !role || key === role;
      (s.perRotation || []).forEach(function (row) {
        var cell = out.rotations[row.rotation - 1];
        if (!cell) return;
        add(cell.team, row);
        add(out.team, row);
        if (!out.byPosition[key]) out.byPosition[key] = empty();
        add(out.byPosition[key], row);
        if (mine) {
          add(cell.mine, row);
          add(out.attack, row);
        }
      });
      Object.keys(out.phases).forEach(function (phase) {
        var row = s.perPhase && s.perPhase[phase];
        add(out.phases[phase].team, row);
        if (mine) add(out.phases[phase].mine, row);
      });
      if (!mine) return;
      out.blocks += s.metrics.blockImpact.blocks || 0;
      ['reception', 'defence'].forEach(function (name) {
        var c = s.metrics[name + 'Quality'].counts;
        out[name].n += c.n;
        out[name].ok += c.ok;
      });
      s.receptionRotation.forEach(function (row, i) {
        ['n', 'ok', 'x'].forEach(function (k) {
          out.receptionRotation[i][k] += row[k];
        });
      });
      s.setFlow.groups.forEach(function (from, i) {
        var to = out.distribution[i];
        to.total += from.total;
        to.kills += from.kills;
        to.errors += from.errors;
        Object.keys(from.byPlayer).forEach(function (number) {
          var at = positions[number] || 'other';
          to.byPosition[at] = (to.byPosition[at] || 0) + from.byPlayer[number];
        });
      });
      if (!s.zones) return;
      if (!out.zones) {
        out.zones = { inferred: true, unknown: 0, allowed: [] };
        six.forEach(function (z) {
          out.zones['z' + z] = Object.assign(empty(), { inPlay: 0 });
        });
      }
      out.zones.unknown += s.zones.unknown;
      s.zones.allowed.forEach(function (z) {
        if (out.zones.allowed.indexOf(z) < 0) out.zones.allowed.push(z);
      });
      six.forEach(function (z) {
        add(out.zones['z' + z], s.zones['z' + z]);
        out.zones['z' + z].inPlay += s.zones['z' + z].inPlay;
      });
    });
    return deepFreeze(out);
  }

  // ------------------------------------------------------------------ indicators of a position (4.14)
  function positionCode(position) {
    var up = String(position || '').toUpperCase();
    if (DEFAULT_TIERS[up]) return up;
    return ROLE_CODE[roleKey(position)] || null;
  }
  function offered(position) {
    var d = DEFAULT_TIERS[positionCode(position)];
    return d ? d.K1.concat(d.K2, d.K3) : [];
  }
  // Ordered tiers of a position: the default table. The Duel and LIVE COURT still use its key indicators (K1); the
  // player sheet shows the indicators of the position in one list (indicators).
  function tiers(position) {
    var d = DEFAULT_TIERS[positionCode(position)];
    if (!d) return null;
    return deepFreeze({ K1: d.K1.slice(), K2: d.K2.slice(), K3: d.K3.slice() });
  }
  // The indicators of a position in one list, the most important first (the order of the default table).
  function indicators(position) {
    return offered(position);
  }

  root.VolleyPlayer = {
    SKILLS: SKILLS,
    METRICS: deepFreeze(JSON.parse(JSON.stringify(METRICS))),
    METRIC_ORDER: METRIC_ORDER.slice(),
    ROLE_CODES: ['S', 'OH', 'MB', 'OPP', 'L'],
    roleKey: roleKey,
    roleCode: function (position) {
      return ROLE_CODE[roleKey(position)] || null;
    },
    outcome: outcome,
    receptionGrade: receptionGrade,
    serveTally: function (events) {
      return serveTally(events || []);
    },
    skillEfficiency: function (source, skill, events) {
      return skillEfficiency(source || {}, skill, events || []);
    },
    // True when the player is in the line-up of a rally (libero replacement applied): the Spectator View « FOLLOW » status.
    onCourt: onCourtIn,
    identity: identity,
    distribution: distribution,
    stats: stats,
    offered: offered,
    indicators: indicators,
    tiers: tiers,
    efficiencyBand: efficiencyBand,
    group: group,
    evolution: evolution,
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
