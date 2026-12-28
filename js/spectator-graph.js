/* VolleyLive spectator view — GRAPH: score and fault evolution charts.
   Spec: docs/specs/UI-SPECTATOR-GRAPH.md. */
(function () {
  'use strict';
  var t = window.VolleyI18n.t;
  var P = window.VolleySpectatorParts,
    st = P.state;
  var I18N = P.I18N,
    $ = P.$,
    esc = P.esc,
    num = P.num;

  function svgLine(x1, y1, x2, y2, className) {
    return '<line class="' + className + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '"></line>';
  }
  function svgText(x, y, text, anchor, className) {
    return (
      '<text class="' +
      (className || 'graph-label') +
      '" x="' +
      x +
      '" y="' +
      y +
      '" text-anchor="' +
      (anchor || 'middle') +
      '">' +
      esc(text) +
      '</text>'
    );
  }
  function scoreCellState(item, side) {
    if (item.scoringTeam !== side || !item.pointClassification) return 'neutral';
    if (item.pointClassification === 'SIDE_OUT') return 'so';
    return side === 'HOME' ? 'bp-home' : 'bp-away';
  }
  function scoreCellAria(item, side) {
    var value = side === 'HOME' ? item.homeScore : item.awayScore;
    var state = scoreCellState(item, side);
    var suffix = state === 'so' ? ', ' + I18N.sideOut : state.indexOf('bp-') === 0 ? ', ' + I18N.breakPoint : '';
    return side + ' ' + value + suffix + ', ' + t('spectator.rallyLower', { n: item.rallyOrdinal });
  }
  function faultCellAria(item, side) {
    var home = side === 'HOME',
      value = home ? item.cumulativeHomeFaults : item.cumulativeAwayFaults;
    var increment = home ? item.homeFaultIncrement : item.awayFaultIncrement;
    return (
      side +
      ', ' +
      t('spectator.cumulativeFaults', { n: value }) +
      (increment
        ? ', ' + t(increment > 1 ? 'spectator.newFaultsMany' : 'spectator.newFaultsOne', { n: increment })
        : '') +
      ', ' +
      t('spectator.rallyLower', { n: item.rallyOrdinal })
    );
  }
  function renderValueRows(items, kind) {
    var value = function (item, side) {
      if (kind === 'score') return side === 'HOME' ? item.homeScore : item.awayScore;
      return side === 'HOME' ? item.cumulativeHomeFaults : item.cumulativeAwayFaults;
    };
    return ['HOME', 'AWAY']
      .map(function (side) {
        var cells = items
          .map(function (item) {
            var state, aria;
            if (kind === 'score') {
              state = scoreCellState(item, side);
              aria = scoreCellAria(item, side);
            } else {
              var increment = side === 'HOME' ? item.homeFaultIncrement : item.awayFaultIncrement;
              state = increment ? 'new-fault' : 'neutral';
              aria = faultCellAria(item, side);
            }
            return (
              '<div class="evolution-cell ' +
              kind +
              '-cell ' +
              state +
              '" data-rally-key="' +
              esc(item.rallyKey) +
              '" role="img" aria-label="' +
              esc(aria) +
              '"><span aria-hidden="true">' +
              value(item, side) +
              '</span></div>'
            );
          })
          .join('');
        return (
          '<div class="evolution-grid value-row ' +
          kind +
          '-row ' +
          side.toLowerCase() +
          '"><strong class="row-label">' +
          side +
          '</strong>' +
          cells +
          '</div>'
        );
      })
      .join('');
  }
  // « Money time » (as the coach's score-gap charts, UI-PLAYER-CARD-164): the last 5 points of the set, from the rally where
  // a team reaches 20 (10 in the deciding set). The rally is looked for in the whole set, the chart may show only the end.
  function moneyStartOrdinal() {
    var rules = st.model.rules || { setsToWin: 3, setPoints: 25, decidingSetPoints: 15 },
      deciding = st.model.currentSet === (rules.setsToWin === 2 ? 3 : 5),
      start = (deciding ? rules.decidingSetPoints : rules.setPoints) - 5,
      first = st.model.rallies.find(function (item) {
        return Math.max(num(item.homeScore, 0), num(item.awayScore, 0)) >= start;
      });
    return first ? num(first.rallyOrdinal, 0) : 0;
  }
  function moneyMarkup(items, x, width, top, plotH, chartKind) {
    var startOrd = moneyStartOrdinal(),
      idx = [];
    items.forEach(function (item, i) {
      if (startOrd && num(item.rallyOrdinal, 0) >= startOrd) idx.push(i);
    });
    if (!idx.length) return '';
    var newestFirst = items.length > 1 && num(items[0].rallyOrdinal, 0) > num(items[items.length - 1].rallyOrdinal, 0),
      entry = newestFirst ? idx[idx.length - 1] : idx[0],
      // The bar is where the money time starts; when the chart begins after it, the whole chart is in it, with no bar.
      entering = num(items[entry].rallyOrdinal, 0) === startOrd,
      edge = entering ? x(entry) : newestFirst ? width : 0,
      from = newestFirst ? 0 : edge,
      to = newestFirst ? (entering ? edge : width) : width,
      id = 'spMoneyHatch' + chartKind,
      labelX = newestFirst ? to - 6 : from + 6;
    return (
      '<defs><pattern id="' +
      id +
      '" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line class="sp-money-hatch" x1="0" y1="0" x2="0" y2="8"></line></pattern></defs>' +
      '<g class="sp-money"><rect class="sp-money-zone" x="' +
      from +
      '" y="' +
      top +
      '" width="' +
      (to - from).toFixed(2) +
      '" height="' +
      plotH +
      '"></rect><rect x="' +
      from +
      '" y="' +
      top +
      '" width="' +
      (to - from).toFixed(2) +
      '" height="' +
      plotH +
      '" fill="url(#' +
      id +
      ')"></rect>' +
      (entering ? svgLine(x(entry), top, x(entry), top + plotH, 'sp-money-line') : '') +
      '<text class="sp-money-label" x="' +
      labelX +
      '" y="' +
      (top + 13) +
      '" text-anchor="' +
      (newestFirst ? 'end' : 'start') +
      '">' +
      esc(t('player.impact.moneyTime')) +
      '</text></g>'
    );
  }
  function deltaChartMarkup(items, valueKey, chartKind, labels, accessibleLabel, measuredWidth) {
    var n = items.length,
      width = Math.max(100, measuredWidth || n * 100),
      height = 178,
      top = 13,
      bottom = 31;
    var plotH = height - top - bottom,
      zeroY = top + plotH / 2;
    var magnitude = Math.max(
      2,
      items.reduce(function (mx, item) {
        return Math.max(mx, Math.abs(num(item[valueKey], 0)));
      }, 0)
    );
    var y = function (v) {
      return zeroY - (v / magnitude) * (plotH / 2 - 7);
    };
    var columnWidth = width / Math.max(1, n);
    var x = function (i) {
      return i * columnWidth + columnWidth / 2;
    };
    var markup = moneyMarkup(items, x, width, top, plotH, chartKind);
    for (var tick = -magnitude; tick <= magnitude; tick++) {
      markup += svgLine(0, y(tick), width, y(tick), tick === 0 ? 'graph-zero' : 'graph-grid horizontal');
    }
    items.forEach(function (item, i) {
      markup += svgLine(x(i), top, x(i), top + plotH, 'graph-grid vertical');
      markup += svgText(x(i), height - 10, item.rallyOrdinal, 'middle', 'rally-label');
    });
    if (items.length) {
      var path = items
        .map(function (item, i) {
          return (i ? 'L' : 'M') + x(i) + ' ' + y(item[valueKey]);
        })
        .join(' ');
      if (chartKind === 'score') {
        var area =
          'M' +
          x(0) +
          ' ' +
          zeroY +
          ' ' +
          items
            .map(function (item, i) {
              return 'L' + x(i) + ' ' + y(item[valueKey]);
            })
            .join(' ') +
          ' L' +
          x(items.length - 1) +
          ' ' +
          zeroY +
          ' Z';
        markup += '<path class="delta-area score-area" d="' + area + '"></path>';
      }
      if (items.length > 1) markup += '<path class="delta-series ' + chartKind + '-series" d="' + path + '"></path>';
      items.forEach(function (item, i) {
        var value = item[valueKey];
        markup +=
          '<circle class="delta-point ' +
          chartKind +
          '-point" data-rally-key="' +
          esc(item.rallyKey) +
          '" data-value="' +
          value +
          '" cx="' +
          x(i) +
          '" cy="' +
          y(value) +
          '" r="5"><title>' +
          esc(t('spectator.rallyDelta', { n: item.rallyOrdinal, delta: value })) +
          '</title></circle>';
      });
    }
    var yLabels =
      '<div class="chart-y-labels" aria-hidden="true"><span>' +
      esc(labels.positive) +
      '</span><span>' +
      esc(labels.zero) +
      '</span><span>' +
      esc(labels.negative) +
      '</span></div>';
    return (
      '<div class="evolution-grid evolution-chart-grid">' +
      yLabels +
      '<svg class="delta-line-chart ' +
      chartKind +
      '-delta-chart" viewBox="0 0 ' +
      width +
      ' ' +
      height +
      '" preserveAspectRatio="none" role="img" aria-label="' +
      esc(accessibleLabel) +
      '"><title>' +
      esc(accessibleLabel) +
      '</title>' +
      markup +
      '</svg></div><div class="axis-title">' +
      I18N.pointsPlayed +
      '</div>'
    );
  }
  function updateSetSelector() {
    var select = $('evolutionSet');
    var options = (st.model.availableSets || [])
      .map(function (setNo) {
        return '<option value="' + setNo + '">' + esc(t('common.setLower', { set: setNo })) + '</option>';
      })
      .join('');
    if (select.innerHTML !== options) select.innerHTML = options;
    if (st.model.currentSet != null) select.value = String(st.model.currentSet);
    select.disabled = !st.model.availableSets.length;
    var atLive = st.model.currentSet == null || st.model.currentSet === st.model.liveSet;
    $('returnToLive').hidden = atLive || st.model.noMatch;
    // « DIRECT · SET 2 »: the part after the dot has its own span, which a phone hides (the list already says the set).
    var statusText = st.model.noMatch
        ? t('spectator.noMatchUpper')
        : atLive
          ? t('spectator.liveSet', { set: st.model.liveSet })
          : t('spectator.replaySet', { set: st.model.currentSet }),
      cut = statusText.indexOf(' · '),
      statusEl = $('liveSetStatus');
    // One inner span, so the chip (a flex box) keeps a single item and the text stays « DIRECT · SET 2 ».
    var inner = document.createElement('span');
    inner.appendChild(document.createTextNode(cut < 0 ? statusText : statusText.slice(0, cut)));
    if (cut >= 0) {
      var rest = document.createElement('span');
      rest.className = 'live-set-rest';
      rest.textContent = statusText.slice(cut);
      inner.appendChild(rest);
    }
    statusEl.replaceChildren(inner);
    $('liveSetStatus').classList.toggle('is-replay', !atLive && !st.model.noMatch);
  }
  function renderGraphs(v) {
    var empty = st.model.rallies.length === 0,
      scroll = $('graphContent'),
      previousScroll = scroll.scrollLeft;
    $('graphContent').hidden = empty;
    $('graphEmpty').hidden = !empty;
    updateSetSelector();
    if (empty) {
      $('scoreRows').innerHTML = '';
      $('faultRows').innerHTML = '';
      $('scoreChart').innerHTML = deltaChartMarkup(
        [],
        'scoreDelta',
        'score',
        { positive: I18N.scorePositive, zero: I18N.scoreZero, negative: I18N.scoreNegative },
        t('spectator.scoreEvoEmpty', { set: st.model.currentSet })
      );
      $('faultChart').innerHTML = deltaChartMarkup(
        [],
        'faultDelta',
        'fault',
        { positive: I18N.faultPositive, zero: I18N.faultZero, negative: I18N.faultNegative },
        t('spectator.faultEvoEmpty', { set: st.model.currentSet })
      );
      return;
    }
    var rows = v.rows;
    $('evolutionCanvas').style.setProperty('--visible-rally-count', rows.length);
    $('scoreRows').innerHTML = renderValueRows(rows, 'score');
    $('faultRows').innerHTML = renderValueRows(rows, 'fault');
    var finalItem = st.model.rallies[st.model.rallies.length - 1];
    var scoreLabel = t('spectator.scoreEvoLabel', {
      set: st.model.currentSet,
      home: finalItem.homeScore,
      away: finalItem.awayScore,
      delta: t(finalItem.scoreDelta >= 0 ? 'spectator.plusN' : 'spectator.minusN', {
        n: Math.abs(finalItem.scoreDelta),
      }),
    });
    var faultLabel = t('spectator.faultEvoLabel', {
      set: st.model.currentSet,
      home: finalItem.cumulativeHomeFaults,
      away: finalItem.cumulativeAwayFaults,
      delta:
        finalItem.faultDelta === 0
          ? t('spectator.zero')
          : t(finalItem.faultDelta > 0 ? 'spectator.plusN' : 'spectator.minusN', { n: Math.abs(finalItem.faultDelta) }),
    });
    function fillCharts(plotWidth) {
      $('scoreChart').innerHTML = deltaChartMarkup(
        rows,
        'scoreDelta',
        'score',
        { positive: I18N.scorePositive, zero: I18N.scoreZero, negative: I18N.scoreNegative },
        scoreLabel,
        plotWidth
      );
      $('faultChart').innerHTML = deltaChartMarkup(
        rows,
        'faultDelta',
        'fault',
        { positive: I18N.faultPositive, zero: I18N.faultZero, negative: I18N.faultNegative },
        faultLabel,
        plotWidth
      );
    }
    fillCharts(0);
    requestAnimationFrame(function () {
      var row = document.querySelector('.score-row'),
        label = row && row.querySelector('.row-label');
      if (!row || !label || !row.offsetWidth) return;
      var plotWidth = row.getBoundingClientRect().width - label.getBoundingClientRect().width;
      if (plotWidth > 1) fillCharts(plotWidth);
    });
    $('scoreSummary').textContent = scoreLabel;
    $('faultSummary').textContent = faultLabel;
    if (st.evolutionBrowsing) scroll.scrollLeft = previousScroll;
    else if (v.p.order === 'oldestFirst')
      requestAnimationFrame(function () {
        scroll.scrollLeft = scroll.scrollWidth;
      });
    $('returnLive').hidden = st.model.finished || st.model.currentSet !== st.model.liveSet || !st.evolutionBrowsing;
  }

  P.svgLine = svgLine;
  P.svgText = svgText;
  P.scoreCellState = scoreCellState;
  P.scoreCellAria = scoreCellAria;
  P.faultCellAria = faultCellAria;
  P.renderValueRows = renderValueRows;
  P.deltaChartMarkup = deltaChartMarkup;
  P.moneyStartOrdinal = moneyStartOrdinal;
  P.updateSetSelector = updateSetSelector;
  P.renderGraphs = renderGraphs;
})();
