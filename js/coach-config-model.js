/* VolleyLive Coach View — configurator model (« Configurer la vue coach »): catalogue of views, catalogue of coach
   needs, recommendation, tab order and the « PLUS » overflow. Pure functions, no DOM: tests/unit/coach-config.test.js.
   Spec: docs/specs/UI-COACH-CONFIG.md (phases 1 and 2: one profile on the device). */
(function () {
  'use strict';
  var CONFIG = {
    importance: { ESSENTIAL: 3, IMPORTANT: 2, SECONDARY: 1 },
    strength: { primary: 3, complementary: 1 },
    coverageBonus: 2, // a view covering at least two ticked needs
    redundancyPenalty: 1, // per need covered better (primary) by another available view, at most 3
    redundancyMax: 3,
    highlyRecommended: 9, // recommendation score from which a view is « fortement recommandée »
    recommended: 3, // from which a view is recommended and included by default
    manyViews: 8, // from 8 included views, warn that some go to « PLUS »
    overviewBonus: 25, // overview tab when score and summary needs are ticked
    tabMinWidth: 100, // px per tab in the tab bar; the « ⌂ » tab and « PLUS » take one slot each
    moreFromWidth: 700, // « PLUS » on the iPad only; below, every tab stays in the bar (the Coach View targets the iPad)
  };

  // Views of the Coach View. `tab` = Coach View tab built today; FUTURE views are listed but cannot be included.
  var VIEWS = [
    { id: 'overview', tab: 'overview', label: 'coach.overviewTitle', status: 'AVAILABLE' },
    { id: 'live-court', tab: 'live-court', label: 'coachConfig.viewLiveCourt', status: 'AVAILABLE' },
    { id: 'rotations', tab: 'rotations', label: 'coach.team', status: 'AVAILABLE' },
    { id: 'players', tab: 'players', label: 'coach.players', status: 'AVAILABLE' },
    { id: 'attack', tab: 'attack', label: 'attackShare.title', status: 'AVAILABLE' },
    { id: 'timeout', tab: 'timeout', label: 'summary.timeoutTab', status: 'AVAILABLE', rule: 'live' },
    { id: 'set-summary', tab: 'set-summary', label: 'summary.tab', status: 'AVAILABLE', rule: 'completedSet' },
    { id: 'insights', tab: 'insights', label: 'coachConfig.viewInsights', status: 'AVAILABLE' },
    { id: 'analysis', tab: 'analysis', label: 'coachAnalysis.title', status: 'AVAILABLE' },
    { id: 'momentum', label: 'coachConfig.viewMomentum', status: 'FUTURE' },
    { id: 'reception', label: 'coachConfig.viewReception', status: 'FUTURE' },
    { id: 'serve', label: 'coachConfig.viewServe', status: 'FUTURE' },
    { id: 'distribution', label: 'coachConfig.viewDistribution', status: 'FUTURE' },
    { id: 'since-event', label: 'coachConfig.viewSinceEvent', status: 'FUTURE' },
    { id: 'errors', label: 'coachConfig.viewErrors', status: 'FUTURE' },
    { id: 'timeline', label: 'coachConfig.viewTimeline', status: 'FUTURE' },
  ];
  // Today's fixed tab bar: the default when the coach has not configured anything.
  var DEFAULT_ORDER = ['overview', 'live-court', 'rotations', 'players', 'timeout', 'set-summary'];

  // Coach needs by concern; p = primary views, c = complementary views.
  var CATEGORIES = [
    {
      id: 'overview',
      label: 'coachConfig.catOverview',
      needs: [
        { id: 'follow-score', label: 'coachConfig.needFollowScore', p: ['overview'], c: ['live-court'] },
        {
          id: 'see-runs',
          label: 'coachConfig.needSeeRuns',
          p: ['set-summary', 'momentum'],
          c: ['timeout', 'insights'],
        },
        { id: 'momentum', label: 'coachConfig.needMomentum', p: ['momentum'], c: ['overview', 'timeout'] },
        { id: 'priority-alerts', label: 'coachConfig.needPriorityAlerts', p: ['insights'], c: [] },
        { id: 'last-events', label: 'coachConfig.needLastEvents', p: ['timeline'], c: ['live-court'] },
      ],
    },
    {
      id: 'rotations',
      label: 'coachConfig.catRotations',
      needs: [
        { id: 'compare-rotations', label: 'coachConfig.needCompareRotations', p: ['rotations'], c: ['set-summary'] },
        {
          id: 'weakest-rotation',
          label: 'coachConfig.needWeakestRotation',
          p: ['rotations'],
          c: ['overview', 'insights'],
        },
        { id: 'so-by-rotation', label: 'coachConfig.needSoByRotation', p: ['rotations'], c: ['set-summary'] },
        { id: 'bp-by-rotation', label: 'coachConfig.needBpByRotation', p: ['rotations'], c: ['set-summary'] },
        { id: 'attack-by-rotation', label: 'coachConfig.needAttackByRotation', p: ['attack'], c: ['distribution'] },
      ],
    },
    {
      id: 'players',
      label: 'coachConfig.catPlayers',
      needs: [
        { id: 'compare-position', label: 'coachConfig.needComparePosition', p: ['players', 'analysis'], c: ['attack'] },
        { id: 'follow-player', label: 'coachConfig.needFollowPlayer', p: ['live-court'], c: ['players'] },
        { id: 'compare-attackers', label: 'coachConfig.needCompareAttackers', p: ['attack'], c: ['players'] },
        { id: 'analyse-setter', label: 'coachConfig.needAnalyseSetter', p: ['distribution'], c: [] },
        { id: 'analyse-libero', label: 'coachConfig.needAnalyseLibero', p: ['reception'], c: ['players'] },
        { id: 'player-trend', label: 'coachConfig.needPlayerTrend', p: ['attack'], c: ['analysis', 'live-court'] },
      ],
    },
    {
      id: 'reception',
      label: 'coachConfig.catReception',
      needs: [
        {
          id: 'serve-target',
          label: 'coachConfig.needServeTarget',
          p: ['reception'],
          c: ['set-summary', 'timeout', 'insights'],
        },
        { id: 'reception-quality', label: 'coachConfig.needReceptionQuality', p: ['reception'], c: ['overview'] },
        { id: 'compare-receivers', label: 'coachConfig.needCompareReceivers', p: ['reception'], c: ['set-summary'] },
        { id: 'serve-efficiency', label: 'coachConfig.needServeEfficiency', p: ['serve'], c: ['overview'] },
        { id: 'serve-targets', label: 'coachConfig.needServeTargets', p: ['serve'], c: [] },
      ],
    },
    {
      id: 'attack',
      label: 'coachConfig.catAttack',
      needs: [
        { id: 'attack-efficiency', label: 'coachConfig.needAttackEfficiency', p: ['attack'], c: ['overview'] },
        { id: 'set-destinations', label: 'coachConfig.needSetDestinations', p: ['distribution'], c: [] },
        { id: 'efficiency-by-position', label: 'coachConfig.needEfficiencyByPosition', p: ['attack'], c: [] },
        { id: 'in-out-system', label: 'coachConfig.needInOutSystem', p: ['distribution'], c: ['attack'] },
        { id: 'attack-patterns', label: 'coachConfig.needAttackPatterns', p: ['analysis'], c: [] },
      ],
    },
    {
      id: 'tactics',
      label: 'coachConfig.catTactics',
      needs: [
        { id: 'since-timeout', label: 'coachConfig.needSinceTimeout', p: ['timeout', 'since-event'], c: ['insights'] },
        { id: 'since-substitution', label: 'coachConfig.needSinceSubstitution', p: ['since-event'], c: ['insights'] },
        { id: 'change-impact', label: 'coachConfig.needChangeImpact', p: ['since-event'], c: [] },
        { id: 'opportunities', label: 'coachConfig.needOpportunities', p: ['insights'], c: [] },
        { id: 'rally-dna', label: 'coachConfig.needRallyDna', p: ['analysis'], c: [] },
      ],
    },
    {
      id: 'errors',
      label: 'coachConfig.catErrors',
      needs: [
        { id: 'direct-errors', label: 'coachConfig.needDirectErrors', p: ['set-summary', 'errors'], c: ['timeout'] },
        { id: 'lost-points', label: 'coachConfig.needLostPoints', p: ['set-summary', 'errors'], c: [] },
        { id: 'errors-by-player', label: 'coachConfig.needErrorsByPlayer', p: ['errors'], c: ['set-summary'] },
        { id: 'errors-by-rotation', label: 'coachConfig.needErrorsByRotation', p: ['errors'], c: [] },
        { id: 'error-types', label: 'coachConfig.needErrorTypes', p: ['errors'], c: ['set-summary'] },
      ],
    },
  ];

  function view(id) {
    return VIEWS.filter(function (v) {
      return v.id === id;
    })[0];
  }
  function allNeeds() {
    var out = [];
    CATEGORIES.forEach(function (c) {
      c.needs.forEach(function (n) {
        out.push(Object.assign({ category: c.id }, n));
      });
    });
    return out;
  }
  function need(id) {
    return allNeeds().filter(function (n) {
      return n.id === id;
    })[0];
  }
  function available(v) {
    return !!v && v.status === 'AVAILABLE';
  }
  // A need with no available view at all (its views are all « à venir »).
  function needWithoutView(n) {
    return !n.p.concat(n.c).some(function (id) {
      return available(view(id));
    });
  }

  /* Recommendation (spec -05): for each view, Σ importance × strength over the ticked needs it covers, + bonus from two
     covered needs, − redundancy when another available view is primary for a need this one only complements.
     profile.needs = { needId: 'ESSENTIAL' | 'IMPORTANT' | 'SECONDARY' } (ticked needs only). */
  function recommend(profile, cfg) {
    cfg = cfg || CONFIG;
    var ticked = Object.keys(profile.needs || {});
    return VIEWS.map(function (v) {
      var score = 0,
        covered = [],
        highest = 0,
        redundancy = 0;
      ticked.forEach(function (id) {
        var n = need(id);
        if (!n) return;
        var imp = cfg.importance[profile.needs[id]] || 0,
          primary = n.p.indexOf(v.id) >= 0,
          comp = n.c.indexOf(v.id) >= 0;
        if (!primary && !comp) return;
        score += imp * (primary ? cfg.strength.primary : cfg.strength.complementary);
        covered.push(id);
        highest = Math.max(highest, imp);
        if (
          !primary &&
          n.p.some(function (other) {
            return available(view(other));
          })
        )
          redundancy += cfg.redundancyPenalty;
      });
      if (covered.length >= 2) score += cfg.coverageBonus;
      score -= Math.min(cfg.redundancyMax, redundancy);
      var level = !covered.length
        ? 'none'
        : score >= cfg.highlyRecommended
          ? 'high'
          : score >= cfg.recommended
            ? 'recommended'
            : 'other';
      return { id: v.id, view: v, score: score, covered: covered, highest: highest, level: level };
    });
  }

  // Included views: recommended available views, plus manual inclusions, minus manual exclusions (spec -06).
  function included(profile, recs) {
    var excl = profile.excluded || [],
      incl = profile.includedManual || [];
    return recs
      .filter(function (r) {
        if (!available(r.view)) return false;
        if (excl.indexOf(r.id) >= 0) return false;
        return incl.indexOf(r.id) >= 0 || r.level === 'high' || r.level === 'recommended';
      })
      .map(function (r) {
        return r.id;
      });
  }

  // Tab priority (spec -08): importance dominates, then recommendation score, coverage and context bonus.
  function tabPriority(rec, profile, cfg) {
    cfg = cfg || CONFIG;
    var bonus =
      rec.id === 'overview' && profile.needs && profile.needs['follow-score'] && profile.needs['see-runs']
        ? cfg.overviewBonus
        : 0;
    return rec.highest * 100 + rec.score * 10 + rec.covered.length + bonus;
  }
  // Order of the included views: the manual order when the coach moved a tab (MANUAL), else by priority.
  function order(profile, recs, cfg) {
    cfg = cfg || CONFIG;
    var ids = included(profile, recs),
      byId = {};
    recs.forEach(function (r) {
      byId[r.id] = r;
    });
    if (profile.layoutMode === 'MANUAL' && Array.isArray(profile.order)) {
      var kept = profile.order.filter(function (id) {
          return ids.indexOf(id) >= 0;
        }),
        added = ids.filter(function (id) {
          return kept.indexOf(id) < 0;
        });
      return kept.concat(added);
    }
    return ids.slice().sort(function (a, b) {
      return (
        tabPriority(byId[b], profile, cfg) - tabPriority(byId[a], profile, cfg) ||
        DEFAULT_ORDER.indexOf(a) - DEFAULT_ORDER.indexOf(b)
      );
    });
  }

  // Essential needs left without any included view (spec -07).
  function uncoveredEssential(profile, includedIds) {
    return Object.keys(profile.needs || {}).filter(function (id) {
      var n = need(id);
      return (
        n &&
        profile.needs[id] === 'ESSENTIAL' &&
        !n.p.concat(n.c).some(function (v) {
          return includedIds.indexOf(v) >= 0;
        })
      );
    });
  }

  /* Tab bar split (spec -10): tabs that fit the width are visible, the rest go to « PLUS » in the same order; the
     active tab always stays visible, taking the place of the last visible one. */
  function splitTabs(tabs, width, active, cfg) {
    cfg = cfg || CONFIG;
    var slots = Math.max(3, Math.floor(width / cfg.tabMinWidth) - 1); // one slot for « ⌂ »
    if (width < cfg.moreFromWidth || tabs.length <= slots) return { visible: tabs.slice(), more: [] };
    var visible = tabs.slice(0, slots - 1),
      more = tabs.slice(slots - 1);
    var i = more.indexOf(active);
    if (i >= 0) {
      var moved = visible.pop();
      visible.push(active);
      more.splice(i, 1);
      more.unshift(moved);
    }
    return { visible: visible, more: more };
  }

  // The tabs of a saved profile, or today's tab bar when there is none or it is unreadable (spec -20).
  function tabsOf(profile) {
    if (!profile || profile.schemaVersion !== 1 || !profile.needs) return DEFAULT_ORDER.slice();
    var recs = recommend(profile),
      list = order(profile, recs);
    return list.length ? list : DEFAULT_ORDER.slice();
  }

  window.VolleyCoachConfig = {
    CONFIG: CONFIG,
    VIEWS: VIEWS,
    CATEGORIES: CATEGORIES,
    DEFAULT_ORDER: DEFAULT_ORDER,
    view: view,
    need: need,
    allNeeds: allNeeds,
    available: available,
    needWithoutView: needWithoutView,
    recommend: recommend,
    included: included,
    tabPriority: tabPriority,
    order: order,
    uncoveredEssential: uncoveredEssential,
    splitTabs: splitTabs,
    tabsOf: tabsOf,
  };
})();
