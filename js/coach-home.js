/* Volley Live Coach UI — visual home screen (« Accueil »): one card per Coach View page. The thumbnail is a snapshot
   of the page in the current theme (images/coach-home/<theme>/<page>.jpg, made by tools/coach_home_snapshots.py): it only shows what the page looks
   like. The attention state of the card (border, marker, status line) is computed live from the page data.
   Spec: docs/specs/UI-COACH-HOME.md. */
(function () {
  'use strict';
  var P = window.VolleyCoachParts;
  if (!P) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    esc = P.esc,
    content = P.content;

  function currentSet() {
    return +C.data.match.currentSet || 1;
  }
  function setRallies() {
    return C.data.rallies.filter(function (r) {
      return r.set === currentSet();
    });
  }
  function eventsOf(rallies) {
    var out = [];
    rallies.forEach(function (r) {
      out = out.concat(r.actions || []);
    });
    return out;
  }
  function pct(n, d) {
    return d ? Math.round((n * 100) / d) : null;
  }

  // ------------------------------------------------------------------ cards (fixed order, spec -03)
  function card(id, title, attention, status) {
    return { id: id, title: title, attention: attention || 'neutral', status: status || '' };
  }
  function overviewCard() {
    var rr = setRallies(),
      mt = P.metrics(rr, eventsOf(rr)),
      so = pct(mt.so.n, mt.so.d),
      critical = P.status('so', so, mt.so.d) === 'critical';
    return card(
      'overview',
      t('coach.overviewTitle'),
      critical ? 'warning' : 'neutral',
      critical ? t('coachHome.statusSideOut', { value: so + ' %' }) : ''
    );
  }
  // « Alertes » (UI-COACH-INSIGHTS): the card takes the most severe active alert as its attention.
  function insightsCard() {
    var m = P.insightsModel ? P.insightsModel() : null;
    if (!m) return null;
    var top = m.visible[0],
      active = m.visible.length + m.waiting.length;
    return card(
      'insights',
      t('coachInsights.title'),
      top ? { CRITICAL: 'critical', WATCH: 'warning', OPPORTUNITY: 'positive' }[top.severity] : 'neutral',
      active ? (active > 1 ? t('coachHome.statusInsightsMany', { n: active }) : t('coachHome.statusInsightsOne')) : ''
    );
  }
  function rotationsCard() {
    var saved = C.phase;
    C.phase = 'all';
    var rows = P.rotationMetrics(setRallies());
    C.phase = saved;
    var weakest = rows.slice().sort(function (a, b) {
        return a.diff - b.diff;
      })[0],
      watch = weakest && weakest.total && weakest.diff <= -2;
    return card(
      'rotations',
      t('coach.team'),
      watch ? 'warning' : 'neutral',
      watch ? t('coachHome.statusRotation', { rotation: weakest.label, diff: weakest.diff }) : ''
    );
  }
  // « Part & efficacité » exists when the roster has an OPP; a partial capture makes it unavailable-looking.
  function attackCard() {
    var hm = P.attackHomeModel ? P.attackHomeModel() : null;
    if (!hm) return null;
    var partial = hm.model.coverage.partial;
    return card(
      'attack',
      t('attackShare.title'),
      partial ? 'unavailable' : 'neutral',
      partial ? t('coachHome.statusCoverage') : ''
    );
  }
  // « Synthèse » (REQ4: « Temps mort » and « Fin de set » merged): there when it has a moment to show; on the live
  // match, a run of the opponent in the set in progress is a warning from 3 points, critical from 4.
  function summaryCard() {
    if (!P.summaryMoments || !P.summaryMoments().length) return null;
    var live = !C.data.replay && P.completedSets().indexOf(currentSet()) < 0,
      runs = live ? P.summaryModelFor(currentSet()).runs : [],
      last = runs[runs.length - 1],
      oppRun = last && last.team === 'OPP' ? last.length : 0;
    return card(
      'set-summary',
      t('summary.tab'),
      oppRun >= 4 ? 'critical' : oppRun >= 3 ? 'warning' : 'neutral',
      oppRun >= 3 ? t('coachHome.statusRun', { n: oppRun }) : ''
    );
  }

  // The snapshot of the page in the current theme (images/coach-home/<theme>/<page>.jpg).
  function shotSrc(id) {
    var theme = window.VolleyTheme ? window.VolleyTheme.current() : 'night';
    return 'images/coach-home/' + theme + '/' + id + '.jpg';
  }
  var MARK = { warning: '⚠', critical: '‼', positive: '▲', unavailable: '?' };
  function cardHTML(c, empty) {
    var stateText = c.status ? ' ' + c.status : '';
    return (
      '<button type="button" class="ch-card' +
      (c.attention !== 'neutral' ? ' att-' + c.attention : '') +
      '" data-home-open="' +
      c.id +
      '" aria-label="' +
      esc(t('coachHome.open', { title: c.title }) + stateText) +
      '">' +
      (MARK[c.attention] ? '<span class="ch-mark" aria-hidden="true">' + MARK[c.attention] + '</span>' : '') +
      '<span class="ch-frame" aria-hidden="true">' +
      (empty
        ? '<span class="ch-none">' + esc(t('coachHome.notEnough')) + '</span>'
        : '<img class="ch-shot" src="' + shotSrc(c.id) + '" alt="" loading="lazy" decoding="async">') +
      '</span><span class="ch-title">' +
      esc(c.title) +
      '</span>' +
      (c.status ? '<span class="ch-status">' + esc(c.status) + '</span>' : '') +
      '</button>'
    );
  }
  // Attention guarded: a card whose state fails to compute stays, neutral, and still opens its page (spec -14).
  function safe(builder, id, title) {
    try {
      return builder();
    } catch (error) {
      console.error('VolleyLive home card ' + id + ':', error);
      return card(id, title);
    }
  }

  function renderHome() {
    var empty = C.data.empty,
      m = C.data.match,
      h =
        '<div class="ch-head"><h1 class="coach-title ch-heading" tabindex="-1">' +
        esc(t('coachHome.title')) +
        '<span class="dot">.</span></h1>';
    if (!empty) {
      var sc = P.scoreNow(),
        ss = P.setSummary(m, C.data.rallies);
      h +=
        '<p class="ch-score">' +
        esc(m.team.name || t('coach.us')) +
        ' <strong>' +
        sc.a +
        ' – ' +
        sc.b +
        '</strong> ' +
        esc(m.opponent.name || t('coach.opponent')) +
        ' · SET ' +
        currentSet() +
        ' · SETS ' +
        ss.a +
        '–' +
        ss.b +
        '</p>';
    }
    h += '</div>';
    if (empty) {
      h +=
        P.emptyActions() +
        '<div class="ch-grid">' +
        [
          card('overview', t('coach.overviewTitle')),
          card('live-court', 'Live court'),
          card('rotations', t('coach.team')),
          card('players', t('coach.players')),
        ]
          .map(function (c) {
            return cardHTML(c, true);
          })
          .join('') +
        '</div>';
      content.innerHTML = h;
      return;
    }
    var cards = [
      safe(overviewCard, 'overview', t('coach.overviewTitle')),
      safe(insightsCard, 'insights', t('coachInsights.title')),
      card('live-court', 'Live court'),
      safe(rotationsCard, 'rotations', t('coach.team')),
      card('players', t('coach.players')),
      card('matrix', t('matrix.title')),
      safe(attackCard, 'attack', t('attackShare.title')),
      safe(summaryCard, 'set-summary', t('summary.tab')),
    ].filter(Boolean);
    h +=
      '<div class="ch-grid">' +
      cards
        .map(function (c) {
          return cardHTML(c, false);
        })
        .join('') +
      '</div>' +
      P.footer(t('coach.reference', { n: '00' }));
    content.innerHTML = h;
  }

  P.renderHome = renderHome;
})();
