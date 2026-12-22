/* VolleyLive — match MVP model: the suggested candidates and the saved decision (pure: no DOM, no storage).
   Spec: docs/specs/UI-COACH-MVP.md.

   It reads the Coach data of the match (statistics/adapter.js toCoachData) through the player model
   (js/shared-player-model.js, window.VolleyPlayer) and the limits of coach-live-config.js (VolleyCoachConfig.mvp).

     VolleyMvpModel.options({ data, roster, mode, focus, limits }) ->
       { mode, ranked, groups: [{ id, items: [{ number, name, position, figures, also }], enough }], focus, roster }
     VolleyMvpModel.decide(choice, previous, nowIso) -> the `match.mvp` object to save (null for an invalid choice)
     VolleyMvpModel.label(mvp)                       -> { kind: 'PLAYER' | 'TEAM' | 'NONE', number, name } or null
     VolleyMvpModel.of(raw)                          -> the saved `match.mvp` of a stored match, or null
     VolleyMvpModel.figures(mvp, data, roster)       -> { group, items: [{ label, value }] } for a chosen player (report)
     VolleyMvpModel.history(entries, team)           -> { matches, decided, players: [{ number, name, count, matches }],
                                                          team: { count, matches } } (palmarès, M2)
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

  // ------------------------------------------------------------------ M2: report and history
  // The saved decision of a stored match (Capture v1 document, or its match object); null when undecided or invalid.
  function of(raw) {
    var m = raw && raw.match && typeof raw.match === 'object' ? raw.match : raw,
      mvp = m && m.mvp;
    return label(mvp) ? mvp : null;
  }
  function pct(v) {
    return v == null ? 'NA' : v + ' %';
  }
  function count(v) {
    return v == null ? 'NA' : String(v);
  }
  // The figures shown with a chosen player (report cover, UI-COACH-MVP-40): those of the group he was chosen from;
  // for a player picked from the list, the group his match fits (setter, else attacker when he attacked, else
  // defender). Labels are i18n keys of the MVP screen.
  function figures(mvp, data, roster) {
    if (!mvp || mvp.type !== 'PLAYER') return null;
    var f = figuresOf(data, mvp.number);
    if (!f) return null;
    var p = cleanRoster(roster).filter(function (r) {
        return r.number === mvp.number;
      })[0],
      group = GROUPS.indexOf(mvp.group) >= 0 ? mvp.group : null;
    if (!group)
      group =
        p && p.role === 'setter' && f.setterAttacks ? 'SETTER' : f.attacks || !f.defences ? 'ATTACKER' : 'DEFENDER';
    var items = {
      ATTACKER: [
        ['mvp.mEfficiency', pct(f.attackEfficiency)],
        ['mvp.mPoints', count(f.kills)],
        ['mvp.mAttacks', count(f.attacks)],
      ],
      DEFENDER: [
        ['mvp.mKept', count(f.kept)],
        ['mvp.mRate', pct(f.defenceRate)],
        ['mvp.mDefences', count(f.defences)],
      ],
      SETTER: [
        ['mvp.mOnSets', pct(f.attackOnSets)],
        ['mvp.mAttacks', count(f.setterAttacks)],
      ],
    }[group];
    return {
      group: group,
      items: items.map(function (x) {
        return { label: x[0], value: x[1] };
      }),
    };
  }
  function sameTeam(entry, team) {
    if (!team) return true;
    if (team.id && entry.teamId) return String(team.id) === String(entry.teamId);
    return (
      String(team.name || '')
        .trim()
        .toLowerCase() ===
      String(entry.teamName || '')
        .trim()
        .toLowerCase()
    );
  }
  // Palmarès (UI-COACH-MVP-41, -42): the decisions of the matches of one team, counted from the matches themselves
  // (nothing stored apart). entries: [{ id, date, title, opponent, result, teamId, teamName, mvp }]; team: { id, name }.
  // Players are keyed by shirt number (the name of the latest award); sorted by awards, then latest award, then number.
  function history(entries, team) {
    var list = (entries || [])
        .filter(function (e) {
          return e && sameTeam(e, team);
        })
        .sort(function (a, b) {
          return String(b.date || '').localeCompare(String(a.date || ''));
        }),
      players = {},
      out = { matches: list.length, decided: 0, players: [], team: { count: 0, matches: [] } };
    list.forEach(function (e) {
      var mvp = label(e.mvp) ? e.mvp : null;
      if (!mvp) return;
      out.decided++;
      var award = {
        id: e.id,
        date: e.date || '',
        title: e.title || '',
        opponent: e.opponent || '',
        result: e.result || '',
      };
      if (mvp.type === 'TEAM') {
        out.team.count++;
        out.team.matches.push(award);
      } else if (mvp.type === 'PLAYER') {
        var key = Number(mvp.number),
          row = players[key] || (players[key] = { number: key, name: mvp.name || '', count: 0, matches: [] });
        row.count++;
        row.matches.push(award);
      }
    });
    out.players = Object.keys(players)
      .map(function (k) {
        return players[k];
      })
      .sort(function (a, b) {
        return (
          b.count - a.count || String(b.matches[0].date).localeCompare(String(a.matches[0].date)) || a.number - b.number
        );
      });
    return out;
  }

  root.VolleyMvpModel = {
    GROUPS: GROUPS,
    options: options,
    decide: decide,
    label: label,
    limits: limitsOf,
    of: of,
    figures: figures,
    history: history,
  };
})(typeof window !== 'undefined' ? window : globalThis);
