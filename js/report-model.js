/* VolleyLive — Match report model (UI-REPORTS-GENERATION): one plain, versioned structure built once per generation
   from the rallies of a match; the only input of the HTML report (and of its print / PDF rendering). Metrics come from
   the Coach View functions (VolleySetSummary, attack efficiency of UI-COACH-OPP). Pure functions, no DOM:
   tests/unit/report-model.test.js. Spec: docs/specs/UI-REPORTS-GENERATION.md.

   Input:
     { match: { id, name, date, us, them, roster: [{ number, name, position }] },
       sets: [{ setNo, rallies: [rally] }],            rally: the Coach View model rally (UI-COACH-SET-SUMMARY) plus
                                                          actions: [{ id, player, action, result, scoreA, scoreB }],
                                                          attacks: [{ playerId, outcome }]
       events: [raw event],                              every event of the document (data quality)
       timeouts: [{ set, team: 'US'|'OPP', afterRally }], subs: [{ set, out, in, afterRally }],
       appVersion, generatedAt (ISO), settings: { minSample, takeaways } }
   Texts are keys with parameters; the renderer translates them. */
(function () {
  'use strict';
  var SCHEMA = 1;
  var SETTINGS = { minSample: 5, takeaways: 5 };
  var WON = ['K', 'S', 'B', 'E', 'W'],
    LOST = ['a', 's', 'r', 'o', 'k', 'c', 'b', 'x'];
  // Metric registry (-05): nothing appears in a report without an entry here.
  var REGISTRY = [
    { id: 'so', label: 'fullReport.kpiSo', formula: 'fullReport.defSo', sample: true },
    { id: 'bp', label: 'fullReport.kpiBp', formula: 'fullReport.defBp', sample: true },
    { id: 'att', label: 'fullReport.kpiAtt', formula: 'fullReport.defAtt', sample: true },
    { id: 'kill', label: 'fullReport.kpiKill', formula: 'fullReport.defKill', sample: true },
    { id: 'rec', label: 'fullReport.kpiRec', formula: 'fullReport.defRec', sample: true },
    { id: 'err', label: 'fullReport.kpiErr', formula: 'fullReport.defErr', sample: true },
    { id: 'runUs', label: 'fullReport.kpiRunUs', formula: 'fullReport.defRunUs', sample: false },
    { id: 'runOpp', label: 'fullReport.kpiRunOpp', formula: 'fullReport.defRunOpp', sample: false },
  ];

  // ------------------------------------------------------------------ SHA-256 (log hash, -10), synchronous
  var K256 = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98,
    0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
    0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8,
    0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
    0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819,
    0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
    0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
    0xc67178f2,
  ];
  function utf8(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c >= 0xd800 && c < 0xdc00 && i + 1 < str.length) {
        c = 0x10000 + ((c - 0xd800) << 10) + (str.charCodeAt(++i) - 0xdc00);
      }
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }
  function sha256(str) {
    var bytes = utf8(str),
      bitLen = bytes.length * 8,
      H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19],
      W = new Array(64),
      i,
      j;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    for (i = 7; i >= 0; i--) bytes.push(i >= 4 ? 0 : (bitLen >>> (i * 8)) & 255);
    function rotr(x, n) {
      return (x >>> n) | (x << (32 - n));
    }
    for (i = 0; i < bytes.length; i += 64) {
      for (j = 0; j < 16; j++)
        W[j] =
          (bytes[i + j * 4] << 24) | (bytes[i + j * 4 + 1] << 16) | (bytes[i + j * 4 + 2] << 8) | bytes[i + j * 4 + 3];
      for (j = 16; j < 64; j++) {
        var s0 = rotr(W[j - 15], 7) ^ rotr(W[j - 15], 18) ^ (W[j - 15] >>> 3),
          s1 = rotr(W[j - 2], 17) ^ rotr(W[j - 2], 19) ^ (W[j - 2] >>> 10);
        W[j] = (W[j - 16] + s0 + W[j - 7] + s1) | 0;
      }
      var a = H[0],
        b = H[1],
        c = H[2],
        d = H[3],
        e = H[4],
        f = H[5],
        g = H[6],
        h = H[7];
      for (j = 0; j < 64; j++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25),
          ch = (e & f) ^ (~e & g),
          t1 = (h + S1 + ch + K256[j] + W[j]) | 0,
          S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22),
          maj = (a & b) ^ (a & c) ^ (b & c),
          t2 = (S0 + maj) | 0;
        h = g;
        g = f;
        f = e;
        e = (d + t1) | 0;
        d = c;
        c = b;
        b = a;
        a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0;
      H[1] = (H[1] + b) | 0;
      H[2] = (H[2] + c) | 0;
      H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0;
      H[5] = (H[5] + f) | 0;
      H[6] = (H[6] + g) | 0;
      H[7] = (H[7] + h) | 0;
    }
    return H.map(function (x) {
      return ('00000000' + (x >>> 0).toString(16)).slice(-8);
    }).join('');
  }
  // Canonical serialisation: keys sorted, no whitespace.
  function canonical(v) {
    if (v === null || typeof v !== 'object') return JSON.stringify(v === undefined ? null : v);
    if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
    return (
      '{' +
      Object.keys(v)
        .sort()
        .map(function (k) {
          return JSON.stringify(k) + ':' + canonical(v[k]);
        })
        .join(',') +
      '}'
    );
  }

  // ------------------------------------------------------------------ metrics
  function ratio(n, d, min) {
    return { n: n, d: d, value: d ? n / d : null, small: d < min };
  }
  function attackTally(attacks) {
    var t = { n: attacks.length, kills: 0, errors: 0, blocked: 0 };
    attacks.forEach(function (a) {
      if (a.outcome === 'KILL') t.kills++;
      else if (a.outcome === 'ERROR') t.errors++;
      else if (a.outcome === 'BLOCKED') t.blocked++;
    });
    t.eff = t.n ? (t.kills - t.errors - t.blocked) / t.n : null;
    return t;
  }
  function kpis(rallies, cfg) {
    var S = window.VolleySetSummary,
      m = S.build({ rallies: rallies }),
      attacks = [],
      rec = { n: 0, good: 0 };
    rallies.forEach(function (r) {
      attacks = attacks.concat(r.attacks || []);
      if (r.server === 'OPP' && r.receiver) {
        rec.n++;
        if (r.receiver.quality === '✓') rec.good++;
      }
    });
    var att = attackTally(attacks);
    return {
      summary: m,
      values: {
        so: Object.assign(ratio(m.so.n, m.so.d, cfg.minSample), { status: m.status.so }),
        bp: Object.assign(ratio(m.bp.n, m.bp.d, cfg.minSample), { status: m.status.bp }),
        att: {
          n: att.kills - att.errors - att.blocked,
          d: att.n,
          value: att.eff,
          small: att.n < cfg.minSample,
          kills: att.kills,
          errors: att.errors,
          blocked: att.blocked,
        },
        kill: ratio(att.kills, att.n, cfg.minSample),
        rec: ratio(rec.good, rec.n, cfg.minSample),
        err: Object.assign(ratio(m.errors.n, m.errors.d, cfg.minSample), { status: m.status.errors }),
        runUs: { n: m.maxRun.us, d: null, value: m.maxRun.us, small: false },
        runOpp: { n: m.maxRun.opp, d: null, value: m.maxRun.opp, small: false, status: m.status.run },
      },
    };
  }

  // Takeaways (-06): the end-of-set lead rules on the match, then on each set where they say something else.
  function takeaways(matchSummary, sets, cfg) {
    var S = window.VolleySetSummary,
      conf = JSON.parse(JSON.stringify(S.CONFIG)),
      out = [],
      seen = {};
    conf.suggestions.max = cfg.takeaways;
    function key(s) {
      return s.rule + ':' + (s.rotation || s.number || s.type || '');
    }
    S.build({ rallies: matchSummary.rallies, config: conf }).suggestions.forEach(function (s) {
      if (s.rule === 'fallback' && out.length) return;
      seen[key(s)] = true;
      out.push({ scope: 'match', rule: s.rule, params: s });
    });
    sets.forEach(function (set) {
      if (set.rallies.length < cfg.minSample) return;
      S.build({ rallies: set.rallies, config: conf }).suggestions.forEach(function (s) {
        if (s.rule === 'fallback' || seen[key(s)]) return;
        seen[key(s)] = true;
        out.push({ scope: 'set', setNo: set.setNo, rule: s.rule, params: s });
      });
    });
    return out.slice(0, cfg.takeaways);
  }

  // ------------------------------------------------------------------ players: one list of entries each (-08)
  function own(e) {
    return e && e.player != null && e.player !== 'A' && e.player !== 'T' && e.player !== '';
  }
  function outcomeOf(e) {
    return e.result === 'point' ? 'point' : e.result === 'error' ? 'error' : 'neutral';
  }
  function players(match, sets) {
    var byId = {},
      roster = match.roster || [];
    roster.forEach(function (p) {
      byId[String(p.number)] = {
        id: String(p.number),
        number: p.number,
        name: p.name || '',
        position: p.position || '',
        entries: [],
        attacks: [],
      };
    });
    var seq = 0;
    sets.forEach(function (set) {
      set.rallies.forEach(function (r, ri) {
        (r.actions || []).forEach(function (e) {
          if (!own(e)) return;
          var id = String(e.player),
            p = byId[id] || (byId[id] = { id: id, number: e.player, name: '', position: '', entries: [], attacks: [] });
          seq++;
          p.entries.push({
            seq: seq,
            n: p.entries.length + 1,
            set: set.setNo,
            rally: ri + 1,
            scoreUs: +e.scoreA || 0,
            scoreOpp: +e.scoreB || 0,
            action: String(e.action || ''),
            outcome: outcomeOf(e),
            grade: e.grade == null ? null : e.grade,
          });
        });
        (r.attacks || []).forEach(function (a) {
          if (byId[a.playerId]) byId[a.playerId].attacks.push(a);
        });
      });
    });
    return Object.keys(byId)
      .map(function (id) {
        var p = byId[id],
          count = function (action, outcome) {
            return p.entries.filter(function (x) {
              return (!action || x.action === action) && (!outcome || x.outcome === outcome);
            }).length;
          },
          rec = p.entries.filter(function (x) {
            return x.action === 'reception';
          });
        var totals = {
          actions: p.entries.length,
          points: count('attack', 'point') + count('service', 'point') + count('block', 'point'),
          kills: count('attack', 'point'),
          aces: count('service', 'point'),
          blocks: count('block', 'point'),
          errors: count(null, 'error'),
          attack: attackTally(p.attacks),
          reception: {
            n: rec.length,
            // The recorded grade (2 good, 0 point lost) when the input gives it, else the result.
            good: rec.filter(function (x) {
              return x.grade == null ? x.outcome === 'point' : x.grade === 2;
            }).length,
            bad: rec.filter(function (x) {
              return x.grade == null ? x.outcome === 'error' : x.grade === 0;
            }).length,
          },
          digs: count('defense', null) - count('defense', 'error'),
        };
        var perSet = sets.map(function (set) {
          var es = p.entries.filter(function (x) {
            return x.set === set.setNo;
          });
          return {
            setNo: set.setNo,
            actions: es.length,
            points: es.filter(function (x) {
              return x.outcome === 'point' && ['attack', 'service', 'block'].indexOf(x.action) > -1;
            }).length,
            errors: es.filter(function (x) {
              return x.outcome === 'error';
            }).length,
          };
        });
        return {
          id: p.id,
          number: p.number,
          name: p.name,
          position: p.position,
          totals: totals,
          perSet: perSet,
          entries: p.entries,
        };
      })
      .filter(function (p) {
        return p.entries.length > 0;
      })
      .sort(function (a, b) {
        return (+a.number || 0) - (+b.number || 0);
      });
  }

  // ------------------------------------------------------------------ data quality (-04)
  function dataQuality(events, sets) {
    var used = {},
      rallyEnds = 0,
      opponent = 0,
      missingRotation = 0;
    sets.forEach(function (set) {
      set.rallies.forEach(function (r) {
        rallyEnds++;
        if (!r.rotation) missingRotation++;
        if (['E', 'k', 'c', 'b'].indexOf(r.cause) > -1) opponent++;
        (r.actions || []).forEach(function (e) {
          used[String(e.id)] = true;
        });
      });
    });
    var excluded = { pending: 0, invalid: 0 },
      missingScore = 0;
    (events || []).forEach(function (e) {
      if (!e || e.set == null || !e.action) excluded.invalid++;
      else if (!used[String(e.id)]) excluded.pending++;
      if (e && (e.scoreA == null || e.scoreB == null)) missingScore++;
    });
    return {
      entries: (events || []).length,
      used: Object.keys(used).length,
      excluded: excluded,
      missingScore: missingScore,
      missingRotation: missingRotation,
      rallyEnds: rallyEnds,
      opponentData: opponent,
    };
  }

  // ------------------------------------------------------------------ build
  function build(input) {
    var cfg = Object.assign({}, SETTINGS, input.settings || {}),
      match = input.match || {},
      sets = (input.sets || []).filter(function (s) {
        return s.rallies && s.rallies.length;
      });
    if (!sets.length) return { error: 'noRally' };
    var all = [];
    sets.forEach(function (s) {
      all = all.concat(s.rallies);
    });
    var matchK = kpis(all, cfg),
      setK = sets.map(function (s) {
        var k = kpis(s.rallies, cfg);
        return { setNo: s.setNo, k: k };
      });
    var setScores = setK.map(function (x) {
        var sc = x.k.summary.score;
        return { setNo: x.setNo, us: sc.us, them: sc.opp, won: sc.us > sc.opp };
      }),
      setsWon = {
        us: setScores.filter(function (s) {
          return s.won;
        }).length,
        them: setScores.filter(function (s) {
          return !s.won;
        }).length,
      };
    var normalized = [];
    sets.forEach(function (s) {
      s.rallies.forEach(function (r) {
        (r.actions || []).forEach(function (e) {
          normalized.push({
            set: s.setNo,
            player: e.player == null ? null : String(e.player),
            action: e.action || null,
            result: e.result || null,
            scoreA: e.scoreA == null ? null : +e.scoreA,
            scoreB: e.scoreB == null ? null : +e.scoreB,
          });
        });
      });
    });
    var logHash = sha256(canonical(normalized)),
      settingsHash = sha256(canonical(cfg)).slice(0, 16),
      timestamp = input.generatedAt || '';
    var model = {
      schemaVersion: SCHEMA,
      generation: {
        id: 'R-' + logHash.slice(0, 8) + '-' + String(timestamp).replace(/\D/g, '').slice(0, 14),
        timestamp: timestamp,
        appVersion: input.appVersion || '',
        logHash: logHash,
        settingsHash: settingsHash,
      },
      settings: cfg,
      match: {
        id: match.id || '',
        name: match.name || '',
        date: match.date || '',
        us: match.us || '',
        them: match.them || '',
        setsWon: setsWon,
        sets: setScores,
        rallies: all.length,
        partial: !!match.partial,
      },
      kpis: {
        match: matchK.values,
        sets: setK.map(function (x) {
          return { setNo: x.setNo, values: x.k.values };
        }),
      },
      takeaways: takeaways(matchK.summary, sets, cfg),
      origins: {
        match: { won: matchK.summary.wonBy, lost: matchK.summary.lostBy },
        sets: setK.map(function (x) {
          return { setNo: x.setNo, won: x.k.summary.wonBy, lost: x.k.summary.lostBy };
        }),
      },
      rotations: matchK.summary.rotations.map(function (x) {
        return {
          rotation: x.rotation,
          won: x.won,
          lost: x.lost,
          net: x.net,
          so: ratio(x.so.n, x.so.d, cfg.minSample),
          bp: ratio(x.bp.n, x.bp.d, cfg.minSample),
        };
      }),
      players: players(match, sets),
      events: {
        timeouts: (input.timeouts || []).slice(),
        subs: (input.subs || []).slice(),
      },
      dataQuality: dataQuality(input.events, sets),
      definitions: REGISTRY.map(function (d) {
        return Object.assign({ minSample: d.sample ? cfg.minSample : null }, d);
      }),
    };
    model.invariants = check(model);
    return model;
  }

  // ------------------------------------------------------------------ invariants (-09)
  function sum(list, f) {
    return list.reduce(function (a, x) {
      return a + f(x);
    }, 0);
  }
  function check(model) {
    var failures = [],
      m = model.match,
      won = sum(m.sets, function (s) {
        return s.us;
      }),
      lost = sum(m.sets, function (s) {
        return s.them;
      }),
      originsWon = sum(WON, function (k) {
        return model.origins.match.won[k];
      }),
      originsLost = sum(LOST, function (k) {
        return model.origins.match.lost[k];
      });
    if (won + lost !== m.rallies) failures.push('rallies');
    if (originsWon !== won || originsLost !== lost) failures.push('origins');
    if (model.dataQuality.rallyEnds !== m.rallies) failures.push('rallyEnds');
    ['so', 'bp'].forEach(function (k) {
      var n = sum(model.kpis.sets, function (s) {
          return s.values[k].n;
        }),
        d = sum(model.kpis.sets, function (s) {
          return s.values[k].d;
        });
      if (n !== model.kpis.match[k].n || d !== model.kpis.match[k].d) failures.push('perSet:' + k);
    });
    if (
      sum(model.rotations, function (r) {
        return r.won;
      }) !== won
    )
      failures.push('rotations');
    model.players.forEach(function (p) {
      var t = p.totals;
      if (t.actions !== p.entries.length) failures.push('player:' + p.id + ':entries');
      if (t.points !== t.kills + t.aces + t.blocks) failures.push('player:' + p.id + ':points');
      if (
        sum(p.perSet, function (s) {
          return s.actions;
        }) !== t.actions ||
        sum(p.perSet, function (s) {
          return s.errors;
        }) !== t.errors
      )
        failures.push('player:' + p.id + ':perSet');
      if (t.attack.kills !== t.kills) failures.push('player:' + p.id + ':kills');
    });
    (function scan(v, path) {
      if (typeof v === 'number' && !isFinite(v)) failures.push('number:' + path);
      else if (v === undefined) failures.push('undefined:' + path);
      else if (v && typeof v === 'object')
        Object.keys(v).forEach(function (k) {
          if (k !== 'invariants') scan(v[k], path + '.' + k);
        });
    })(model, 'model');
    return { ok: !failures.length, failures: failures };
  }

  window.VolleyReportModel = {
    SCHEMA: SCHEMA,
    SETTINGS: SETTINGS,
    REGISTRY: REGISTRY,
    build: build,
    check: check,
    sha256: sha256,
    canonical: canonical,
  };
})();
