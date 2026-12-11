/* VolleyLive — shared player building blocks (spec docs/specs/UI-PLAYER-CARD.md, 4.3 to 4.8).
   Spec: docs/specs/UI-PLAYER-CARD.md.

   Step 2a: one role vocabulary and the court zone label for every screen (-20 to -22, decision D6).
     VolleyPlayerUI.roleShort(position)  -> chip code: FR Pa, R4, C, Po, L / EN S, OH, MB, OPP, L
     VolleyPlayerUI.roleLong(position)   -> label: FR Passeur, R4, Central, Pointu, Libero / EN Setter, OH, MB, OPP, Libero
     VolleyPlayerUI.zone(n)              -> « Zone n »
     VolleyPlayerUI.chip(player, options) -> chip HTML (step 2b, css/player-card.css)
   `position` is any role value of the data: roster value (setter, oh, mb, opp, libero), unified JSON code (SET, OH,
   MB, OPP, LIB) or role code (S, L). An unknown value is returned in capitals, an empty one as « — ». */
(function (root) {
  'use strict';
  var KEY = {
    set: 'S',
    setter: 'S',
    s: 'S',
    oh: 'OH',
    mb: 'MB',
    opp: 'OPP',
    opposite: 'OPP',
    lib: 'L',
    libero: 'L',
    l: 'L',
  };
  function t(key, params) {
    return root.VolleyI18n ? root.VolleyI18n.t(key, params) : key;
  }
  function code(position) {
    return KEY[String(position == null ? '' : position).toLowerCase()] || null;
  }
  function label(kind, position) {
    var c = code(position);
    if (c) return t('player.' + kind + '.' + c);
    var raw = String(position == null ? '' : position).trim();
    return raw ? raw.toUpperCase() : 'NA';
  }
  function esc(v) {
    if (root.VolleyDom && root.VolleyDom.esc) return root.VolleyDom.esc(v);
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var SIZES = ['xs', 'sm', 'md', 'lg'];
  // Chip of a player (-26 to -32): the jersey number in a circle of the role colour, then the optional name, role code
  // and zone. player = { number, name, position | role }; options = { size: 'xs' | 'sm' | 'md' | 'lg' (default sm),
  // name, role, zone (1 to 6), status, button (opens the sheet), label (accessible name of the button), attrs }.
  // The role is always written (role code in the text, or the long label in the accessible name), never colour alone.
  function chip(player, options) {
    player = player || {};
    options = options || {};
    var size = SIZES.indexOf(options.size) >= 0 ? options.size : 'sm',
      position = player.position != null && player.position !== '' ? player.position : player.role,
      c = code(position),
      number = player.number == null || player.number === '' ? 'NA' : String(player.number),
      text = '';
    if (options.name && player.name) text += '<span class="pc-chip-name">' + esc(player.name) + '</span>';
    if (options.role) text += '<span class="pc-chip-role">' + esc(label('roleShort', position)) + '</span>';
    if (options.zone != null && options.zone !== '')
      text +=
        '<span class="pc-chip-zone">' +
        esc(t('player.zone', { zone: String(options.zone).replace(/^p/i, '') })) +
        '</span>';
    var name = '#' + number + (player.name ? ' ' + player.name : '') + (c ? ' · ' + label('roleLong', position) : ''),
      tag = options.button ? 'button' : 'span',
      attrs =
        ' class="pc-chip pc-chip-' +
        size +
        ' pc-role-' +
        (c || 'none') +
        '"' +
        ' data-player-chip="' +
        esc(number) +
        '"' +
        (c ? ' data-player-role="' + c + '"' : '') +
        (options.status ? ' data-status="' + esc(options.status) + '"' : '') +
        (options.button
          ? ' type="button" aria-label="' + esc(options.label || name) + '"'
          : options.role
            ? ''
            : ' title="' + esc(name) + '"') +
        (options.attrs || '');
    return (
      '<' +
      tag +
      attrs +
      '><span class="pc-chip-dot"' +
      (options.button || options.role ? ' aria-hidden="true"' : ' aria-label="' + esc(name) + '"') +
      '>' +
      esc(number) +
      '</span>' +
      (text ? '<span class="pc-chip-text">' + text + '</span>' : '') +
      '</' +
      tag +
      '>'
    );
  }

  // ------------------------------------------------------------------ indicator tile (-43 to -48, -121 to -124)
  // Skill class kept on the tile so the PLAYER FOCUS styles and tests of each skill still apply.
  var SKILL_CLASS = {
    attackEfficiency: 'attack',
    receptionQuality: 'reception',
    defenceQuality: 'defense',
    serveEffectiveness: 'service',
    blockImpact: 'block',
    setQuality: 'set',
    attackOnSets: 'attack-on-sets',
    attackInvolvement: 'involvement',
  };
  var ICON = {
    attackEfficiency: '⚡',
    receptionQuality: '◉',
    defenceQuality: '◆',
    serveEffectiveness: '➚',
    blockImpact: '♜',
    setQuality: '✋',
    attackOnSets: '⚡',
    attackInvolvement: '◐',
  };
  function metricLabel(id) {
    return t('player.metric.' + id);
  }
  function round(v) {
    return Math.round(v);
  }
  // Two decimals, with the separator of the language of the page (« 0,40 », « 0.40 »).
  function decimal(v) {
    return v.toLocaleString(document.documentElement.lang || undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  // Value of an indicator as written on the tile: signed whole percent for attack, serve and attack on sets, blocks
  // per set with two decimals, regularity as a 0–1 ratio, whole percent otherwise; « NA » when not available (-19).
  function valueText(m) {
    if (!m || m.value == null) return 'NA';
    if (m.metricId === 'blockImpact') return decimal(m.value) + t('player.unit.perSet');
    var v = round(m.value);
    return (m.signed && v > 0 ? '+' : '') + v + ' %';
  }
  function statusWord(m) {
    if (!m.evaluated) return 'N/A';
    if (m.status === 'good') return t('coach.live.statusGood');
    if (m.status === 'watch') return t('coach.live.statusWatch');
    if (m.status === 'difficulty') return t('coach.live.statusDifficulty');
    if (!m.rule && m.value != null) return t('player.noThreshold');
    return '';
  }
  // Raw counts on one line (-121): the counts of the skill and the size of the sample.
  function countsText(m) {
    var c = m.counts || {};
    if (m.metricId === 'blockImpact') {
      if (m.sets === 1)
        return t(m.blocks <= 1 ? 'coach.live.blockSubOneSet' : 'coach.live.blockSubSet', { n: m.blocks || 0 });
      return t(m.blocks <= 1 ? 'coach.live.blockSubOne' : 'coach.live.blockSub', {
        n: m.blocks || 0,
        sets: m.sets || 0,
      });
    }
    if (m.metricId === 'receptionQuality')
      return t('player.counts.receptionQuality', {
        ok: c.ok || 0,
        n: c.n || 0,
        bad: c.o || 0,
        x: c.x || 0,
      });
    if (m.metricId === 'serveEffectiveness')
      return t('player.counts.serveEffectiveness', {
        good:
          c.good > 1
            ? t('player.service.goods', { n: c.good })
            : c.good === 1
              ? t('player.service.goodOne')
              : t('player.service.goodNone'),
        aces:
          c.aces > 1
            ? t('player.service.aces', { n: c.aces })
            : c.aces === 1
              ? t('player.service.aceOne')
              : t('player.service.aceNone'),
        errors:
          c.x > 1
            ? t('player.service.errors', { n: c.x })
            : c.x === 1
              ? t('player.service.errorOne')
              : t('player.service.errorNone'),
        n: c.n || 0,
      });
    if (m.metricId === 'attackInvolvement')
      return t('player.counts.' + m.metricId, { mine: c.mine || 0, team: c.team || 0 });
    return t('player.counts.' + m.metricId, { ok: c.ok || 0, o: c.o || 0, x: c.x || 0, n: c.n || 0 });
  }
  // A low or insufficient sample is only the red circled « ! » on the counts line (-122, -123).
  function lowSample(m) {
    return m.sample === 'low' || m.sample === 'insufficient';
  }
  function sampleMark(m) {
    var name = esc(t('player.lowSample'));
    return lowSample(m)
      ? '<i class="pc-low-sample" role="img" aria-label="' + name + '" title="' + name + '">!</i>'
      : '';
  }
  function trendSymbol(trend) {
    return trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→';
  }
  function trendHTML(m) {
    if (!m.trend) return '<span class="focus-eff-trend pc-trend-none" aria-hidden="true"></span>';
    return (
      '<span class="focus-eff-trend ' +
      m.trend +
      '" title="' +
      esc(t('coach.live.trendTitle', { n: 5 })) +
      '">' +
      trendSymbol(m.trend) +
      '</span>'
    );
  }
  // The five latest results, oldest to newest; the legend is the tooltip of the row (-124).
  function lastFiveHTML(list) {
    list = (list || []).slice(-5);
    var cells = list.map(function (r) {
      var o = r.result;
      return (
        '<span class="' +
        esc(o) +
        '" title="' +
        esc(t('action.' + r.action) || '') +
        '">' +
        (o === 'positive' ? '✓' : o === 'negative' ? '×' : '−') +
        '</span>'
      );
    });
    // Only the results recorded, no grey filler (product owner, 2026-12-06): with 3 results, 3 marks; the low sample
    // is the red « ! » of the counts line above (-122).
    return (
      '<div class="focus-last-five" role="img" aria-label="' +
      esc(t('coach.live.lastFiveLabel')) +
      '" title="' +
      esc(t('coach.live.last5') + ' ' + t('coach.live.oldestNewest')) +
      '">' +
      cells.join('') +
      '</div>'
    );
  }
  // Curve of a K1 tile from the model points (0–100 %), or « NA » with its reason (UI-COACH-LIVE-11, -13).
  function curveHTML(m) {
    var c = m.curve;
    if (!c) return '';
    if (!c.points) {
      var why = c.reason === 'NO_INTERMEDIATE_CONTACTS' ? 'coach.live.noIntermediate' : 'coach.live.noContact';
      return (
        '<div class="focus-curve focus-curve-na"><span class="metric-na">NA</span><small>' +
        esc(t(why)) +
        '</small></div>'
      );
    }
    var pts = c.points,
      valid = pts.filter(function (p) {
        return p.v != null;
      }),
      W = 420,
      H = 118,
      padL = 34,
      padR = 12,
      padT = 10,
      padB = 24,
      maxX = Math.max(1, pts.length - 1),
      baseY = H - padB,
      midY = padT + (H - padT - padB) / 2,
      coords = valid.map(function (p) {
        return {
          x: padL + ((p.x - 1) / maxX) * (W - padL - padR),
          y: padT + ((100 - Math.max(0, Math.min(100, p.v))) / 100) * (H - padT - padB),
          rally: p.rally,
        };
      }),
      line = coords
        .map(function (p, i) {
          return (i ? 'L' : 'M') + p.x.toFixed(1) + ',' + p.y.toFixed(1);
        })
        .join(' '),
      last = coords[coords.length - 1],
      area =
        'M' +
        coords[0].x.toFixed(1) +
        ',' +
        baseY +
        ' ' +
        coords
          .map(function (p) {
            return 'L' + p.x.toFixed(1) + ',' + p.y.toFixed(1);
          })
          .join(' ') +
        ' L' +
        last.x.toFixed(1) +
        ',' +
        baseY +
        ' Z';
    // Second curve (the involvement: all the attacks), dashed, on the same scale and the same columns.
    var second = (c.second || []).filter(function (p) {
        return p.v != null;
      }),
      line2 = second
        .map(function (p, i) {
          return (
            (i ? 'L' : 'M') +
            (padL + ((p.x - 1) / maxX) * (W - padL - padR)).toFixed(1) +
            ',' +
            (padT + ((100 - Math.max(0, Math.min(100, p.v))) / 100) * (H - padT - padB)).toFixed(1)
          );
        })
        .join(' ');
    function hline(y, cls) {
      return (
        '<line x1="' +
        padL +
        '" x2="' +
        (W - padR) +
        '" y1="' +
        y +
        '" y2="' +
        y +
        '"' +
        (cls ? ' class="' + cls + '"' : '') +
        '/>'
      );
    }
    return (
      '<svg class="focus-curve" viewBox="0 0 ' +
      W +
      ' ' +
      H +
      '" preserveAspectRatio="none" role="img" aria-label="' +
      esc(t('coach.live.curveLabel', { skill: metricLabel(m.metricId) })) +
      '">' +
      hline(padT) +
      hline(midY, 'mid') +
      hline(baseY) +
      '<text x="2" y="14">100%</text><text x="8" y="' +
      (midY + 4) +
      '">50%</text><text x="17" y="' +
      (baseY + 4) +
      '">0%</text><path class="area" d="' +
      area +
      '"/><path class="line" d="' +
      line +
      '"/>' +
      (line2 ? '<path class="line second" d="' + line2 + '"/>' : '') +
      coords
        .map(function (p) {
          return '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="3"/>';
        })
        .join('') +
      '<circle class="last" cx="' +
      last.x.toFixed(1) +
      '" cy="' +
      last.y.toFixed(1) +
      '" r="6"/><text class="rally-axis" x="' +
      last.x.toFixed(1) +
      '" y="' +
      (H - 5) +
      '" text-anchor="middle">R' +
      esc(last.rally) +
      '</text></svg>' +
      (c.second
        ? '<p class="focus-curve-legend"><span class="first">' +
          esc(t('player.involvement.first')) +
          '</span><span class="all">' +
          esc(t('player.involvement.all')) +
          '</span></p>'
        : '')
    );
  }
  // Tooltip of the value: the rule of the position (« NAIA MEN — DEFAULT · R4 : vert ≥ 27.5 %, rouge < 17.5 % »), or
  // « Non évalué pour ce poste » (DOM-THRESHOLDS-11).
  function ruleTitle(m, position) {
    if (!m.evaluated) return t('coach.live.perfNA');
    if (!m.rule) return metricLabel(m.metricId);
    var preset = ((root.VolleyCoachConfig || {}).performanceThresholds || {}).preset || '';
    return t('coach.live.perfTitle', {
      preset: preset,
      role: label('roleShort', position),
      green: m.rule[0],
      red: m.rule[1],
      unit: m.metricId === 'blockImpact' ? ' /set' : ' %',
    });
  }
  // One indicator in its tier (-44): K1 = value, status, trend, counts, last five and curve; K2 = the same without the
  // curve; K3 = one row with label, value, status and trend. options = { tier: 'K1' | 'K2' | 'K3', highlight }.
  function indicatorTile(m, options) {
    options = options || {};
    var tier = options.tier || 'K2',
      status = m.evaluated ? m.status : 'neutral',
      coloured = m.evaluated && m.value != null && status !== 'neutral',
      word = statusWord(m),
      cls =
        'pc-tile pc-tile-' +
        tier.toLowerCase() +
        ' focus-' +
        (SKILL_CLASS[m.metricId] || m.metricId) +
        ' status-' +
        status +
        ' curve-' +
        (m.curveStatus || 'neutral') +
        (m.evaluated ? '' : ' pc-tile-na') +
        (options.highlight ? ' pc-tile-highlight' : ''),
      value =
        '<strong class="focus-perf pc-value ' +
        (coloured ? 'tone-' + status : m.value == null ? 'metric-na' : 'tone-neutral') +
        '" title="' +
        esc(ruleTitle(m, options.role)) +
        '">' +
        esc(valueText(m)) +
        '</strong>',
      wordHTML = word ? '<b class="pc-status">' + esc(word) + '</b>' : '<b class="pc-status" aria-hidden="true"></b>';
    if (tier === 'K3')
      return (
        '<div class="' +
        cls +
        '" data-metric="' +
        m.metricId +
        '"><span class="pc-label" title="' +
        esc(metricLabel(m.metricId)) +
        '">' +
        esc(metricLabel(m.metricId)) +
        '</span>' +
        value +
        wordHTML +
        trendHTML(m) +
        '</div>'
      );
    var counts = countsText(m);
    return (
      '<article class="' +
      cls +
      '" data-metric="' +
      m.metricId +
      '"><header class="pc-label"><span class="pc-icon" aria-hidden="true">' +
      (ICON[m.metricId] || '') +
      '</span><h3 title="' +
      esc(metricLabel(m.metricId)) +
      '">' +
      esc(metricLabel(m.metricId)) +
      '</h3></header><div class="pc-headline">' +
      value +
      trendHTML(m) +
      wordHTML +
      '</div><p class="pc-counts" title="' +
      esc(counts) +
      '"><span>' +
      esc(counts) +
      '</span>' +
      sampleMark(m) +
      (m.warning ? '<b class="focus-perf-warning" title="' + esc(t('coach.live.errorWarning')) + '">⚠</b>' : '') +
      '</p>' +
      (m.kind !== 'WORKLOAD' ? lastFiveHTML(m.lastFive) : '') +
      (tier === 'K1' ? curveHTML(m) : '') +
      '</article>'
    );
  }

  // ------------------------------------------------------------------ attack panels (-153 to -156)
  // One component each, used by the sheet with one player and by the Duel with two (rows = [{ player, zones }] or
  // [{ player, pressure }]). Without the data (the capture records neither the origin zone of an attack nor the grade
  // of the reception before it, open point O12), the panel keeps its place with its « non disponible » frame.
  function panel(cls, title, sub, body) {
    return (
      '<section class="coach-card pc-panel ' +
      cls +
      '"><h3>' +
      esc(title) +
      '</h3>' +
      (sub ? '<p class="pc-panel-sub">' + esc(sub) + '</p>' : '') +
      body +
      '</section>'
    );
  }
  function unavailable(text) {
    return '<p class="pc-unavailable">' + esc(text) + '</p>';
  }
  // « Attaque par zone » (-153, product owner 2026-12-06): each zone holds all its information in one bar of three
  // segments — green on the left (points), blue in the centre (attacks in play), red on the right (errors and blocked
  // attacks) — each as wide as its count, written inside; the bar fills the whole cell, with no zone number and no
  // line of attempts (product owner 2026-12-06). Under 3 attempts the zone is dotted. A zone the rule never gives for
  // the position (OPP 3, 5, 6; OH 1, 3, 5) is greyed and empty; a possible zone without attack is empty.
  // `footer` (optional) writes more under the bar of a zone that has attacks.
  function zoneCell(z, data, footer) {
    var x = (data || {})['z' + z] || {},
      allowed = !data || !data.allowed || data.allowed.indexOf(z) >= 0,
      n = x.attempts || 0,
      small = n < 3;
    if (!allowed || !n)
      return (
        '<div class="pc-zone' +
        (allowed ? ' empty' : ' off') +
        '" data-zone="' +
        z +
        '"' +
        (allowed ? '' : ' aria-hidden="true"') +
        '></div>'
      );
    var faults = (x.errors || 0) + (x.blocked || 0),
      title = t('player.attack.zoneTitle', {
        zone: z,
        ok: x.kills || 0,
        x: x.errors || 0,
        b: x.blocked || 0,
        o: x.inPlay || 0,
        n: n,
      }),
      segment = function (cls, v) {
        return v ? '<i class="' + cls + '" style="flex:' + v + ' 1 0">' + v + '</i>' : '';
      };
    return (
      '<div class="pc-zone' +
      (small ? ' small' : '') +
      '" data-zone="' +
      z +
      '" title="' +
      esc(title) +
      '" aria-label="' +
      esc(title) +
      '"><div class="pc-zone-bar" aria-hidden="true">' +
      segment('point', x.kills || 0) +
      segment('inplay', x.inPlay || 0) +
      segment('fault', faults) +
      '</div>' +
      (footer ? footer(x) : '') +
      '</div>'
    );
  }
  // rows = [{ player, zones, reason, footer }].
  function attackZones(rows) {
    var available = (rows || []).filter(function (r) {
        return r.zones;
      }),
      reason = ((rows || [])[0] || {}).reason;
    if (!available.length)
      return panel(
        'pc-zones',
        t('player.attack.zonesPanel'),
        '',
        unavailable(
          t(reason === 'NOT_FOR_POSITION' ? 'player.attack.zonesNotForPosition' : 'player.attack.zonesUnavailable')
        )
      );
    var body = available
      .map(function (r) {
        return (
          // `r.label` (the Duel): HTML already escaped that says whose court it is.
          (r.label ? '<p class="pc-owner">' + r.label + '</p>' : '') +
          '<div class="pc-zone-court"><span class="pc-zone-net" aria-hidden="true"></span>' +
          [4, 3, 2, 5, 6, 1]
            .map(function (z) {
              return zoneCell(z, r.zones, r.footer);
            })
            .join('') +
          '</div><p class="pc-zone-legend"><i class="point"></i>' +
          esc(t('player.attack.outcomePoint')) +
          '<i class="inplay"></i>' +
          esc(t('player.attack.outcomeInPlay')) +
          '<i class="fault"></i>' +
          esc(t('player.attack.outcomeFault')) +
          '</p>' +
          (r.zones.unknown
            ? '<p class="pc-zone-note">' + esc(t('player.attack.zonesUnknown', { n: r.zones.unknown })) + '</p>'
            : '')
        );
      })
      .join('');
    return panel('pc-zones', t('player.attack.zonesPanel'), t('player.attack.zonesInferred'), body);
  }
  // « Attaque sous pression » (-154): the side-out attacks after a good reception (Point, 2) and after a difficult one
  // (Continue 1, Erreur 0). Each group: its label and « n = », then one bar in three segments with their percentage
  // written inside — Point (accent colour of the theme), Balle jouée (the accent, lighter), Faute ou contre (hatched) —
  // and the chip « Efficacité » with the net efficiency in signed percent (« +11 % »). A group under 3
  // attacks has the red « ! » and no efficiency; a group without attack shows nothing (product owner, 2026-12-06).
  function hittingText(v) {
    if (v == null) return 'NA';
    var n = Math.round(v);
    return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + ' %';
  }
  function pressureRow(key, x) {
    x = x || {};
    var n = x.n || 0,
      title = t('player.attack.pressureTitleRow', {
        point: x.point || 0,
        o: x.inPlay || 0,
        x: x.faultOrBlocked || 0,
        n: n,
      }),
      segment = function (cls, v) {
        var pct = n ? Math.round((v * 100) / n) : 0;
        return v
          ? '<i class="' + cls + '" style="flex:' + v + ' 1 0"><span>' + (pct >= 12 ? pct + '%' : '') + '</span></i>'
          : '';
      };
    return (
      '<div class="pc-pressure-row" data-pressure="' +
      key +
      '"><p class="pc-pressure-head"><span class="pc-pressure-label">' +
      esc(t('player.attack.pressure.' + key)) +
      '</span>' +
      (n ? '<small>n = ' + n + (n < 3 ? ' ' + sampleMark({ sample: 'low' }) : '') + '</small>' : '') +
      '</p>' +
      (n
        ? '<div class="pc-pressure-line"><div class="pc-pressure-bar" role="img" aria-label="' +
          esc(title) +
          '" title="' +
          esc(title) +
          '">' +
          segment('point', x.point || 0) +
          segment('inplay', x.inPlay || 0) +
          segment('fault', x.faultOrBlocked || 0) +
          '</div><span class="pc-pressure-eff"><small>' +
          esc(t('player.attack.efficiency')) +
          '</small><b>' +
          (n < 3 ? 'NA' : hittingText(x.netEfficiency)) +
          '</b></span></div>'
        : '') +
      '</div>'
    );
  }
  function attackPressure(rows) {
    var available = (rows || []).filter(function (r) {
      return r.pressure;
    });
    return panel(
      'pc-pressure',
      t('player.attack.pressureTitle'),
      available.length ? t('player.attack.pressureSub') : '',
      available.length
        ? available
            .map(function (r) {
              return (
                (r.label ? '<p class="pc-owner">' + r.label + '</p>' : '') +
                pressureRow('good', r.pressure.good) +
                pressureRow('difficult', r.pressure.difficult) +
                '<p class="pc-pressure-legend"><i class="point"></i>' +
                esc(t('player.attack.outcomePoint')) +
                '<i class="inplay"></i>' +
                esc(t('player.attack.outcomeInPlay')) +
                '<i class="fault"></i>' +
                esc(t('player.attack.outcomeFault')) +
                '</p>' +
                (r.pressure.unknown
                  ? '<p class="pc-zone-note">' +
                    esc(t('player.attack.pressureUnknown', { n: r.pressure.unknown })) +
                    '</p>'
                  : '')
              );
            })
            .join('')
        : unavailable(t('player.attack.pressureUnavailable'))
    );
  }

  // ------------------------------------------------------------------ table (-49 to -55)
  // The players tables of the application. options = { preset: 'ranking' | 'summary' | 'report' | 'spectator',
  // className, label, columns: [{ label, cls }], rows: [{ player, cells: [html…], open: { origin, tab } }] }. A row
  // with « open » opens the player sheet (44 px at least, Enter and Space, -50); the list of origin of ‹ › is the
  // order of the rows. The cells are HTML already escaped by the caller.
  var PRESET_ROW = { ranking: 44, summary: 44, report: 36, spectator: 36 };
  function table(options) {
    options = options || {};
    var preset = PRESET_ROW[options.preset] ? options.preset : 'ranking',
      rows = options.rows || [],
      interactive = rows.some(function (r) {
        return r.open;
      });
    return (
      '<table class="pc-table pc-table-' +
      preset +
      (options.className ? ' ' + esc(options.className) : '') +
      '"' +
      (options.label ? ' aria-label="' + esc(options.label) + '"' : '') +
      '><thead><tr>' +
      (options.columns || [])
        .map(function (c) {
          return '<th scope="col"' + (c.cls ? ' class="' + esc(c.cls) + '"' : '') + '>' + esc(c.label) + '</th>';
        })
        .join('') +
      '</tr></thead><tbody' +
      (interactive
        ? ' data-open-list="' +
          esc(
            rows
              .map(function (r) {
                return r.player.number;
              })
              .join(',')
          ) +
          '"'
        : '') +
      '>' +
      (rows.length
        ? rows
            .map(function (r) {
              var p = r.player || {},
                open = r.open
                  ? ' data-open-player="' +
                    esc(p.number) +
                    '" data-open-origin="' +
                    esc(r.open.origin || '') +
                    '"' +
                    (r.open.tab ? ' data-open-tab="' + esc(r.open.tab) + '"' : '') +
                    ' tabindex="0" aria-label="' +
                    esc(t('player.openSheetOf', { name: '#' + p.number + (p.name ? ' ' + p.name : '') })) +
                    '"'
                  : '';
              return (
                '<tr' +
                open +
                '>' +
                r.cells
                  .map(function (c, i) {
                    var col = (options.columns || [])[i] || {};
                    return '<td' + (col.cls ? ' class="' + esc(col.cls) + '"' : '') + '>' + c + '</td>';
                  })
                  .join('') +
                '</tr>'
              );
            })
            .join('')
        : '<tr><td colspan="' + Math.max(1, (options.columns || []).length) + '">NA</td></tr>') +
      '</tbody></table>'
    );
  }

  // ------------------------------------------------------------------ counter strip and card (-33 to -42)
  var CODE_KEY = { S: 'setter', OH: 'oh', MB: 'mb', OPP: 'opp', L: 'libero' };
  function statusLabel(status) {
    return status === 'difficulty'
      ? t('coach.live.statusDifficulty')
      : status === 'watch'
        ? t('coach.live.statusWatch')
        : t('coach.live.statusGood');
  }
  // EFF of the strip of an attacker: signed whole percent, « NA » without a value (-41).
  function effText(s) {
    if (s.eff == null) return '<span class="metric-na">NA</span>';
    return (s.eff > 0 ? '+' : '') + s.eff + '%';
  }
  // PTS · ERR · EFF of a card (-40 to -42): size « compact » (LIVE COURT) or « header » (player sheet).
  function counterStrip(s, options) {
    var size = (options && options.size) || 'compact',
      cls = size === 'header' ? 'focus-player-mini' : 'live-mini';
    if (!s)
      return (
        '<div class="' +
        cls +
        ' pc-counter-strip pc-counter-' +
        size +
        '"><span>PTS<b class="metric-na">0</b></span><span>ERR<b class="metric-na">0</b></span><span>EFF<b class="metric-na">NA</b></span></div>'
      );
    var main = s.mainSkill !== 'attack' && s.metrics && s.metrics[s.mainMetric];
    return (
      '<div class="' +
      cls +
      ' pc-counter-strip pc-counter-' +
      size +
      '"><span>PTS<b>' +
      s.points +
      '</b></span><span>ERR<b>' +
      s.errors +
      '</b></span><span>' +
      (main ? esc(t('player.metricShort.' + s.mainMetric)) : 'EFF') +
      '<b' +
      (s.causeMetric && s.causeMetric === s.mainMetric ? ' class="pc-cause tone-' + esc(s.status) + '"' : '') +
      (main ? ' title="' + esc(metricLabel(s.mainMetric)) + '">' : '>') +
      (main ? esc(valueText(main)) : effText(s)) +
      '</b></span></div>'
    );
  }
  // The other key indicators of the position on one line, in small, under the counter strip of a LIVE COURT card
  // (product owner, 2026-12-06): the K1 indicators of the position without the one of EFF; the indicator a problem
  // is about takes the status colour. Always present, so that every card has the same size.
  function indicatorLine(s, ids) {
    var items = (ids || [])
      .filter(function (id) {
        return s && s.metrics && s.metrics[id] && id !== s.mainMetric;
      })
      .slice(0, 3);
    return (
      '<div class="pc-mini-indicators">' +
      items
        .map(function (id) {
          var m = s.metrics[id],
            cause = id === s.causeMetric;
          return (
            '<span class="pc-mini' +
            (cause ? ' pc-cause tone-' + esc(s.status) : '') +
            '" title="' +
            esc(metricLabel(id)) +
            '"><i>' +
            esc(t('player.metricShort.' + id)) +
            '</i>' +
            esc(valueText(m)) +
            '</span>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function trendMark(trend) {
    return trend === 'up' ? '↑' : trend === 'down' ? '↓' : '→';
  }
  // Role tag of a card: the role code in the role colour (`.live-role` keeps the styles of LIVE COURT).
  function roleTag(position) {
    var key = CODE_KEY[code(position)] || '';
    return (
      '<span class="live-role role-' +
      key +
      '" data-player-role="' +
      key +
      '">' +
      esc(label('roleShort', position)) +
      '</span>'
    );
  }
  // A player card (-33 to -39). variant « compact »: the LIVE COURT card, one button that opens the sheet;
  // variant « header »: the card at the head of the player sheet, with its status pill and an alert zone always
  // reserved. s = VolleyPlayer.stats; options = { variant, zone, alert (text, header), indicators (metric ids of the
  // key indicators of the position, compact), empty }.
  function card(player, s, options) {
    options = options || {};
    player = player || {};
    var number = esc(String(player.number == null ? '' : player.number).padStart(2, '0')),
      name = esc(String(player.name || t('coach.player')).toUpperCase());
    if (options.variant === 'header') {
      if (options.empty || !s)
        return (
          '<article class="focus-player-card pc-card pc-card-header status-neutral"><div class="focus-card-id"><span class="live-role empty-role">NA</span><strong class="metric-na">NA</strong></div><b class="metric-na">NA</b>' +
          '<div class="focus-alert focus-alert-empty" aria-hidden="true"></div>' +
          counterStrip(null, { size: 'header' }) +
          '</article>'
        );
      return (
        '<article class="focus-player-card pc-card pc-card-header status-' +
        s.shownStatus +
        '">' +
        // No trend arrow here: the momentum band under the card is the only trend of the sheet. The role chip before the number, the name a little smaller; no zone and no status pill (product owner,
        // 2026-12-06): the border gives the status, the alert zone the problem.
        '<div class="focus-card-id">' +
        roleTag(player.position) +
        '<strong>#' +
        number +
        '</strong></div><b>' +
        name +
        '</b>' +
        // The alert zone keeps its place even without an alert: every card has the same size (-35, REQ6).
        (options.alert
          ? '<div class="focus-alert">⚠ <span>' + esc(options.alert) + '</span></div>'
          : '<div class="focus-alert focus-alert-empty" aria-hidden="true"></div>') +
        counterStrip(s, { size: 'header' }) +
        '</article>'
      );
    }
    var zone = options.zone == null ? '' : String(options.zone);
    if (options.empty || !s)
      return (
        '<article class="live-player-card pc-card pc-card-compact status-neutral" data-position="' +
        esc(zone) +
        '"><div class="live-card-main"><div class="live-card-id"><span class="live-role empty-role">NA</span><strong class="live-number metric-na">NA</strong></div><b class="metric-na">NA</b><span class="live-trend">→</span>' +
        counterStrip(null) +
        indicatorLine(null) +
        '</div></article>'
      );
    return (
      '<button type="button" class="live-player-card pc-card pc-card-compact status-' +
      (s.shownStatus || s.status) +
      '" data-live-player="' +
      esc(player.number) +
      '" data-open-player="' +
      esc(player.number) +
      '" data-open-origin="live-court" data-position="' +
      esc(zone) +
      '" aria-label="' +
      esc(t('coach.live.openFocus', { name: player.name || '' })) +
      // No zone badge (product owner, 2026-12-06); the zone stays in data-position. The role chip before the number;
      // no alert text: a problem colours the border and the indicator it is about.
      '"><div class="live-card-main"><div class="live-card-id">' +
      roleTag(player.position) +
      '<strong class="live-number">#' +
      number +
      '</strong></div><b>' +
      name +
      '</b><span class="live-trend">' +
      trendMark(s.trend) +
      '</span>' +
      counterStrip(s) +
      indicatorLine(s, options.indicators) +
      '</div></button>'
    );
  }

  root.VolleyPlayerUI = {
    chip: chip,
    card: card,
    counterStrip: counterStrip,
    statusLabel: statusLabel,
    table: table,
    attackZones: attackZones,
    attackPressure: attackPressure,
    metricLabel: metricLabel,
    valueText: valueText,
    statusWord: statusWord,
    indicatorTile: indicatorTile,
    lastFive: lastFiveHTML,
    countsText: countsText,
    sampleMark: sampleMark,
    trendSymbol: trendSymbol,
    roleCode: code,
    roleShort: function (position) {
      return label('roleShort', position);
    },
    roleLong: function (position) {
      return label('roleLong', position);
    },
    zone: function (n) {
      return t('player.zone', { zone: n == null || n === '' ? 'NA' : String(n).replace(/^p/i, '') });
    },
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
