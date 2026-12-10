/* Volley Live Coach UI — « Alertes » (Live Coach Intelligence): at most three live insights on the current set, the
   « since the timeout / since the substitution » windows and the history of the set. Engine:
   js/coach-insights-model.js. Spec: docs/specs/UI-COACH-INSIGHTS.md. */
(function () {
  'use strict';
  var P = window.VolleyCoachParts,
    I = window.VolleyCoachInsights;
  if (!P || !I) return;
  var t = window.VolleyI18n.t;
  var C = P.C,
    esc = P.esc,
    content = P.content;
  var SEVERITY = {
    CRITICAL: { cls: 'critical', mark: '‼' },
    WATCH: { cls: 'watch', mark: '⚠' },
    OPPORTUNITY: { cls: 'opportunity', mark: '▲' },
  };

  function currentSet() {
    return +C.data.match.currentSet || 1;
  }
  function setRallies(setNo) {
    var n = setNo || currentSet();
    return C.data.rallies.filter(function (r) {
      return r.set === n;
    });
  }
  // Rallies of the current set for the engine, with our server and the event ids (traceability, spec -01).
  function engineRallies(rr) {
    var base = P.summaryRallies ? P.summaryRallies(rr) : [];
    return base.map(function (x, i) {
      var r = rr[i];
      return Object.assign({}, x, {
        index: i + 1,
        servingPlayer: r.serving === 'A' && r.lineup && r.lineup.p1 != null ? String(r.lineup.p1) : null,
        eventIds: (r.actions || []).map(function (e) {
          return String(e.eventId || e.id);
        }),
      });
    });
  }
  // Substitution of the set placed after the rally in which it was made (its event index `at`, DOM-SUBS).
  function substitutions(rr, setNo) {
    var subs = (C.data.match.subs || []).filter(function (s) {
        return +s.set === setNo;
      }),
      ends = [],
      count = 0;
    rr.forEach(function (r) {
      count += (r.actions || []).length;
      ends.push(count);
    });
    return subs.map(function (s) {
      var after = ends.filter(function (end) {
        return end <= (+s.at || 0);
      }).length;
      return { afterRally: after, out: s.out, in: s['in'] };
    });
  }
  function timeouts(setNo) {
    return (C.data.timeouts || [])
      .filter(function (x) {
        return +x.set === setNo;
      })
      .map(function (x) {
        return { team: x.team, afterRally: +x.afterRally || 0 };
      });
  }
  function model(setNo) {
    var n = setNo || currentSet(),
      rr = setRallies(n),
      m = I.build({ rallies: engineRallies(rr), timeouts: timeouts(n), substitutions: substitutions(rr, n) });
    m.set = n;
    // Insights of the live match are kept with it (UI-COACH-INSIGHTS-ADVANCED-03).
    if (!setNo && P.keepInsights) P.keepInsights(n, m);
    return m;
  }
  function text(x) {
    var params = Object.assign({}, x.params);
    if (params.rotation != null) params.rotation = 'P' + params.rotation;
    if (params.pct == null && 'pct' in x.params) params.pct = 'NA';
    return t(x.key, params);
  }
  // A player named in an alert (« #6 pour #11 ») is a link to his sheet (UI-PLAYER-CARD-75), on its tab « Match » once
  // the tabs exist. Only the jersey numbers of the roster become links; the text is escaped first.
  function linkPlayers(html) {
    var roster = {};
    P.teamPlayers(C.data.match).forEach(function (p) {
      roster[String(p.number)] = true;
    });
    return html.replace(/#(\d+)/g, function (all, n) {
      return roster[n]
        ? '<button type="button" class="ci-player" data-open-player="' +
            n +
            '" data-open-origin="insights" data-open-tab="match" aria-label="' +
            esc(t('player.openSheetOf', { name: all })) +
            '">' +
            all +
            '</button>'
        : all;
    });
  }

  function card(ins) {
    var sev = SEVERITY[ins.severity];
    return (
      '<article class="coach-card ci-card ' +
      sev.cls +
      '"><div class="ci-head"><span class="ci-badge ' +
      sev.cls +
      '"><b aria-hidden="true">' +
      sev.mark +
      '</b> ' +
      esc(
        {
          CRITICAL: t('coachInsights.critical'),
          WATCH: t('coachInsights.watch'),
          OPPORTUNITY: t('coachInsights.opportunity'),
        }[ins.severity]
      ) +
      '</span><span class="ci-meta">' +
      esc(t('coachInsights.since', { n: ins.createdAt, score: ins.score.us + '–' + ins.score.opp })) +
      '</span></div><h3>' +
      linkPlayers(esc(text(ins.title))) +
      '</h3><ul class="ci-evidence">' +
      ins.evidence
        .map(function (e) {
          return '<li>' + linkPlayers(esc(text(e))) + '</li>';
        })
        .join('') +
      '</ul>' +
      (ins.view
        ? '<button type="button" class="ci-open" data-insight-open="' +
          ins.view +
          '"' +
          (ins.rule === 'rotation' ? ' data-insight-rotation="p' + ins.subject + '"' : '') +
          '>' +
          esc(t('coachInsights.openView')) +
          ' ›</button>'
        : '') +
      '</article>'
    );
  }
  function sinceCard(s, title) {
    if (!s) return '';
    var h0 = '<article class="coach-card ci-since"><h3>' + esc(title) + '</h3>';
    // Decision made after the last rally: nothing to measure yet.
    if (!s.rallies) return h0 + '<p class="ci-since-score">' + esc(t('coachInsights.sinceNone')) + '</p></article>';
    return (
      h0 +
      '<p class="ci-since-score">' +
      esc(t('coachInsights.sinceScore', { won: s.won, lost: s.lost, n: s.rallies })) +
      '</p><p>' +
      esc(
        t('coachInsights.sinceRates', {
          so: s.sideOut.n + '/' + s.sideOut.d,
          bp: s.breakPoint.n + '/' + s.breakPoint.d,
        })
      ) +
      '</p>' +
      (s.run && s.run.n >= 2
        ? '<p>' +
          esc(
            s.run.team === 'US'
              ? t('coachInsights.sinceRunUs', { n: s.run.n })
              : t('coachInsights.sinceRunOpp', { n: s.run.n })
          ) +
          '</p>'
        : '') +
      '<p class="ci-note">' +
      esc(t('coachInsights.sinceNote')) +
      '</p></article>'
    );
  }

  // The heading of the other pages: the title and, on the same line, what the page reads.
  function heading(scope) {
    return P.sharedHeading(
      esc(t('coachInsights.title')),
      '',
      scope ? '<p class="ci-score">' + esc(scope) + '</p>' : '',
      'rotations-head ci-head-row'
    );
  }
  function renderInsights() {
    if (C.data.empty) {
      content.innerHTML = heading('') + P.emptyActions();
      return;
    }
    var m = model(),
      sc = P.scoreNow(),
      h = heading(t('coachInsights.scope', { set: currentSet(), us: sc.a, opp: sc.b, n: m.rallyCount }));
    // Capture coverage: without receptions the serve-target detector stays silent (spec -06).
    var served = setRallies().filter(function (r) {
      return r.serving === 'B';
    }).length;
    if (served >= 5 && !m.receptionsRecorded)
      h += '<p class="ci-coverage" role="note">⚠ ' + esc(t('coachInsights.noReceptions')) + '</p>';
    h += '<h2 class="ci-section">' + esc(t('coachInsights.now')) + '</h2>';
    h += m.visible.length
      ? '<div class="ci-cards" aria-live="polite">' + m.visible.map(card).join('') + '</div>'
      : '<p class="coach-card ci-none">' + esc(t('coachInsights.nothing')) + '</p>';
    if (m.waiting.length)
      h +=
        '<p class="ci-waiting">' +
        esc(
          t('coachInsights.waiting', {
            n: m.waiting.length,
            list: m.waiting
              .map(function (x) {
                return text(x.title);
              })
              .join(' · '),
          })
        ) +
        '</p>';
    var subTitle = m.sinceSubstitution
      ? t('coachInsights.sinceSub', {
          inn: m.sinceSubstitution.mark.in,
          out: m.sinceSubstitution.mark.out,
          at: m.sinceSubstitution.at,
        })
      : '';
    if (m.sinceTimeout || m.sinceSubstitution)
      h +=
        '<h2 class="ci-section">' +
        esc(t('coachInsights.sinceTitle')) +
        '</h2><div class="ci-cards">' +
        sinceCard(m.sinceTimeout, m.sinceTimeout ? t('coachInsights.sinceTimeout', { at: m.sinceTimeout.at }) : '') +
        sinceCard(m.sinceSubstitution, subTitle) +
        '</div>';
    if (m.resolved.length)
      h +=
        '<h2 class="ci-section">' +
        esc(t('coachInsights.history')) +
        '</h2><ol class="ci-history">' +
        m.resolved
          .map(function (x) {
            return (
              '<li><span class="ci-badge ' +
              SEVERITY[x.severity].cls +
              '"><b aria-hidden="true">' +
              SEVERITY[x.severity].mark +
              '</b></span> ' +
              esc(text(x.title)) +
              ' <small>' +
              esc(t('coachInsights.historyRange', { from: x.createdAt, to: x.resolvedAt })) +
              '</small></li>'
            );
          })
          .join('') +
        '</ol>';
    h +=
      '<p class="ci-note">' + esc(t('coachInsights.footerNote')) + '</p>' + P.footer();
    content.innerHTML = h;
  }

  // Pop-up of the active alerts, on every page of the Coach View but « Alertes » itself: the most severe one not yet
  // seen, « Voir les alertes » and « × ». Closed or consulted alerts do not come back; a new alert, or one that gets
  // worse, does. Kept in memory only.
  var seen = {};
  function alertKey(m, x) {
    return [C.data.match && C.data.match.id, m.set, x.id, x.severity].join('|');
  }
  function activeAlerts() {
    var m = C.data && !C.data.empty ? model() : null;
    if (!m) return { m: null, list: [] };
    return { m: m, list: m.visible.concat(m.waiting) };
  }
  function acknowledge() {
    var a = activeAlerts();
    a.list.forEach(function (x) {
      seen[alertKey(a.m, x)] = true;
    });
  }
  function showAlert() {
    var box = document.getElementById('coachAlert');
    if (C.view === 'insights') acknowledge();
    var a = C.view === 'insights' ? { list: [] } : activeAlerts(),
      list = a.list.filter(function (x) {
        return !seen[alertKey(a.m, x)];
      }),
      html = '';
    if (list.length) {
      var ins = list[0],
        sev = SEVERITY[ins.severity];
      html =
        '<div class="ci-pop-text"><span class="ci-badge ' +
        sev.cls +
        '"><b aria-hidden="true">' +
        sev.mark +
        '</b> ' +
        esc(
          {
            CRITICAL: t('coachInsights.critical'),
            WATCH: t('coachInsights.watch'),
            OPPORTUNITY: t('coachInsights.opportunity'),
          }[ins.severity]
        ) +
        '</span><strong>' +
        esc(text(ins.title)) +
        '</strong>' +
        (list.length > 1 ? '<small>' + esc(t('coachInsights.popupMore', { n: list.length - 1 })) + '</small>' : '') +
        '</div><button type="button" class="ci-pop-open" data-alert-open>' +
        esc(t('coachInsights.popupOpen')) +
        ' ›</button><button type="button" class="ci-pop-close" data-alert-close aria-label="' +
        esc(t('common.close')) +
        '">×</button>';
    }
    // Written only when it changes, so a screen reader announces an alert once.
    if (box.dataset.html !== html) {
      box.innerHTML = html;
      box.dataset.html = html;
      box.className = 'ci-popup' + (list.length ? ' ' + SEVERITY[list[0].severity].cls : '');
    }
    box.hidden = !html;
    P.screen.classList.toggle('has-alert', !!html);
  }

  P.showAlert = showAlert;
  P.acknowledgeAlerts = acknowledge;
  P.renderInsights = renderInsights;
  P.insightsModel = function (setNo) {
    return C.data && !C.data.empty ? model(setNo) : null;
  };
  P.insightText = text;
  P.insightEngineRallies = engineRallies;
  P.INSIGHT_SEVERITY = SEVERITY;
})();
