/* VolleyLive — match MVP model: the suggested candidates and the saved decision (pure: no DOM, no storage).
   Spec: docs/specs/UI-COACH-MVP.md.

   It reads the Coach data of the match (statistics/adapter.js toCoachData) through the player model
   (js/shared-player-model.js, window.VolleyPlayer) and the limits of coach-live-config.js (VolleyCoachConfig.mvp).

     VolleyMvpModel.options({ data, roster, mode, focus, limits }) ->
       { mode, ranked, groups: [{ id, items: [{ number, name, position, figures, also }], enough }], focus, roster }
     VolleyMvpModel.decide(choice, previous, nowIso) -> the `match.mvp` object to save (null for an invalid choice)
     VolleyMvpModel.label(mvp)                       -> { kind: 'PLAYER' | 'TEAM' | 'NONE', number, name } or null
   choice = { type: 'PLAYER', number, source: 'RECOMMENDED' | 'OTHER_PLAYER', group } | { type: 'TEAM' } | { type: 'NONE' } */
(function (root) {
  'use strict';

  var GROUPS = ['ATTACKER', 'DEFENDER', 'SETTER'];
  var SLOTS = { ATTACKER: 2, DEFENDER: 2, SETTER: 1 };
  var DEFAULT_LIMITS = { attacks: 5, defences: 5, setterAttacks: 10 };

  function limitsOf(given) {
    var cfg = (root.VolleyCoachConfig && root.VolleyCoachConfig.mvp) || {},
      out = {};
    Object.keys(DEFAULT_LIMITS).forEach(function (k) {
      var v = given && given[k] != null ? given[k] : cfg[k];
      out[k] = typeof v === 'number' && v >= 0 ? v : DEFAULT_LIMITS[k];
    });
    return out;
  }
  function role(position) {
    var v = String(position || '').toLowerCase();
    if (v === 'setter' || v === 'set' || v === 's') return 'setter';
    if (v === 'libero' || v === 'lib' || v === 'l') return 'libero';
    return v;
  }
  function round(v) {
    return v == null || !isFinite(v) ? null : Math.round(v);
  }
  function figuresOf(data, number) {
    var P = root.VolleyPlayer;
    if (!P || !data) return null;
    try {
      var s = P.stats(data, number, { kind: 'match' }),
        aos = s.metrics && s.metrics.attackOnSets;
      return {
        attacks: s.attack.attempts,
        kills: s.attack.kills,
        attackErrors: s.attack.errors,
        attackEfficiency: round(s.attack.efficiency),
        defences: s.defence.total,
        kept: s.defence.good,
        defenceRate: round(s.defence.quality),
        setterAttacks: aos && aos.counts ? aos.counts.n : 0,
        attackOnSets: aos ? round(aos.value) : null,
      };
    } catch (error) {
      return null;
    }
  }
  // Ranking rules (P3, P4): the main figure, then the volume, then the lower shirt number.
  var RULES = {
    ATTACKER: {
      eligible: function (p, f, lim) {
        return p.role !== 'libero' && f.attacks >= lim.attacks && f.attackEfficiency != null;
      },
      keys: function (p, f) {
        return [f.attackEfficiency, f.kills, f.attacks];
      },
    },
    DEFENDER: {
      eligible: function (p, f, lim) {
        return f.defences >= lim.defences;
      },
      keys: function (p, f) {
        return [f.kept, f.defenceRate == null ? -1 : f.defenceRate, f.defences];
      },
    },
    SETTER: {
      eligible: function (p, f, lim) {
        return p.role === 'setter' && f.setterAttacks >= lim.setterAttacks && f.attackOnSets != null;
      },
      keys: function (p, f) {
        return [f.attackOnSets, f.setterAttacks];
      },
    },
  };
  function compare(rule) {
    return function (a, b) {
      var ka = rule.keys(a, a.figures),
        kb = rule.keys(b, b.figures);
      for (var i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return kb[i] - ka[i];
      return a.number - b.number;
    };
  }
  function cleanRoster(roster) {
    var seen = {};
    return (roster || [])
      .filter(function (r) {
        var n = r && Number(r.number);
        if (!isFinite(n) || seen[n]) return false;
        seen[n] = true;
        return true;
      })
      .map(function (r) {
        return {
          number: Number(r.number),
          name: String(r.name || ''),
          position: r.position || '',
          role: role(r.position),
        };
      })
      .sort(function (a, b) {
        return a.number - b.number;
      });
  }

  function options(input) {
    var o = input || {},
      mode = o.mode === 'SCORE' || o.mode === 'PLAYER' ? o.mode : 'FULL',
      roster = cleanRoster(o.roster),
      lim = limitsOf(o.limits),
      out = { mode: mode, ranked: mode === 'FULL', groups: [], focus: null, roster: roster };
    if (mode === 'PLAYER') {
      var fp = roster.filter(function (r) {
        return r.number === Number(o.focus);
      })[0];
      if (fp)
        out.focus = { number: fp.number, name: fp.name, position: fp.position, figures: figuresOf(o.data, fp.number) };
      return out;
    }
    if (mode !== 'FULL') return out;
    var withFigures = roster
      .map(function (r) {
        return {
          number: r.number,
          name: r.name,
          position: r.position,
          role: r.role,
          figures: figuresOf(o.data, r.number),
        };
      })
      .filter(function (r) {
        return r.figures;
      });
    var picked = {};
    out.groups = GROUPS.map(function (id) {
      var rule = RULES[id],
        items = withFigures
          .filter(function (r) {
            return rule.eligible(r, r.figures, lim);
          })
          .sort(compare(rule))
          .slice(0, SLOTS[id]);
      items.forEach(function (r) {
        (picked[r.number] = picked[r.number] || []).push(id);
      });
      return { id: id, enough: items.length > 0, items: items };
    });
    out.groups.forEach(function (g) {
      g.items = g.items.map(function (r) {
        return {
          number: r.number,
          name: r.name,
          position: r.position,
          figures: r.figures,
          also: picked[r.number].filter(function (x) {
            return x !== g.id;
          }),
        };
      });
    });
    out.limits = lim;
    return out;
  }

  // One decision per match (P5, P6): a player is one award, whatever group he was chosen from; a later change keeps
  // the first decision date and sets the update date. A choice that is not valid returns null and saves nothing.
  function decide(choice, previous, nowIso, roster) {
    var c = choice || {},
      now = nowIso || new Date().toISOString(),
      first = previous && previous.decidedAt ? previous.decidedAt : now,
      base = { decidedAt: first, updatedAt: now };
    if (c.type === 'TEAM') return Object.assign({ type: 'TEAM', source: 'TEAM', group: null }, base);
    if (c.type === 'NONE') return Object.assign({ type: 'NONE', source: 'NONE', group: null }, base);
    if (c.type !== 'PLAYER') return null;
    var p = cleanRoster(roster).filter(function (r) {
      return r.number === Number(c.number);
    })[0];
    if (!p) return null;
    return Object.assign(
      {
        type: 'PLAYER',
        number: p.number,
        name: p.name,
        source: c.source === 'OTHER_PLAYER' ? 'OTHER_PLAYER' : 'RECOMMENDED',
        group: c.source === 'OTHER_PLAYER' || GROUPS.indexOf(c.group) < 0 ? null : c.group,
      },
      base
    );
  }
  function label(mvp) {
    if (!mvp || ['PLAYER', 'TEAM', 'NONE'].indexOf(mvp.type) < 0) return null;
    return { kind: mvp.type, number: mvp.type === 'PLAYER' ? mvp.number : null, name: mvp.name || '' };
  }

  root.VolleyMvpModel = { GROUPS: GROUPS, options: options, decide: decide, label: label, limits: limitsOf };
})(typeof window !== 'undefined' ? window : globalThis);
