/* VolleyLive — Match report HTML renderer (UI-REPORTS-GENERATION): one self-contained file from the report model
   (js/report-model.js). Content is rendered statically (readable without JavaScript); a small script adds the scope
   toggle, player selector, table filter / sort / totals, timeline ↔ table link, theme and print. The print style
   gives the A4 PDF through the browser print engine (Method A). No network access (CSP), every text escaped.
   Pure string building: tests/unit/report-html.test.js.
   Spec: docs/specs/UI-REPORTS-GENERATION.md. */
(function () {
  'use strict';
  var WON = ['K', 'S', 'B', 'E', 'W'],
    LOST = ['a', 's', 'r', 'o', 'k', 'c', 'b', 'x'],
    STATUS_MARK = { strong: '✓', watch: '○', critical: '✕', neutral: '' },
    OUTCOME_MARK = { point: '✓', error: '✕', neutral: '○' };

  var esc = window.VolleyDom.esc;
  // JSON inside <script type="application/json">: nothing can close the element (-13).
  function safeJson(v) {
    return JSON.stringify(v)
      .replace(/</g, '\\u003c')
      .replace(/>/g, '\\u003e')
      .replace(/&/g, '\\u0026')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');
  }
  function pct(v) {
    return v == null ? 'NA' : Math.round(v * 100) + ' %';
  }
  function signed(v) {
    if (v == null) return 'NA';
    var n = Math.round(v * 100);
    return (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + ' %';
  }

  // ------------------------------------------------------------------ CSS (screen dark, print light A4)
  var CSS = [
    ':root{--bg:#06182b;--panel:#0b2741;--line:#1d4466;--text:#eaf3fb;--muted:#9db4c8;--accent:#18d3f0;--good:#2ee59d;--watch:#ffc31a;--bad:#ff6b6b;--neutral:#8c99a6}',
    'html.light{--bg:#fff;--panel:#f5f8fb;--line:#c9d5e0;--text:#13202d;--muted:#4f6375;--accent:#0b6f9c;--good:#127a4d;--watch:#8a6200;--bad:#b42323;--neutral:#5b6773}',
    '*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.45 -apple-system,"Segoe UI",Roboto,Arial,sans-serif}',
    'main{max-width:1100px;margin:0 auto;padding:16px}a{color:var(--accent)}',
    '.toolbar{position:sticky;top:0;z-index:2;display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 16px;background:var(--panel);border-bottom:1px solid var(--line)}',
    '.toolbar button,.toolbar select{min-height:44px;padding:0 12px;border:1px solid var(--line);border-radius:10px;background:transparent;color:var(--text);font:inherit;font-weight:700}',
    '.toolbar button[aria-pressed=true]{background:var(--accent);color:#031a36;border-color:var(--accent)}',
    '.toolbar .sp{flex:1}button:focus-visible,select:focus-visible,a:focus-visible{outline:3px solid var(--accent);outline-offset:2px}',
    '.cover{padding:24px 0 8px}.cover h1{margin:0;font-size:30px}.cover .teams{font-size:22px;font-weight:800;margin:8px 0}',
    '.cover .final{font-size:40px;font-weight:900;color:var(--accent)}.cover .sets{color:var(--muted);font-weight:700}',
    '.meta{color:var(--muted);font-size:13px}',
    '.mvp{display:flex;gap:14px;align-items:center;max-width:560px;margin:14px 0 8px;padding:12px 16px;border:2px solid var(--watch);border-radius:14px;background:var(--panel)}',
    '.mvp .medal{flex:none;display:grid;place-items:center;width:48px;height:48px;border-radius:50%;background:#ffc31a;color:#1a1300;font-weight:900;font-size:13px;box-shadow:inset 0 0 0 3px #e0a800}',
    '.mvp .who{font-size:19px;font-weight:900}.mvp .what{color:var(--muted);font-size:13px}.mvp .figs{display:flex;flex-wrap:wrap;gap:4px 16px;margin-top:4px;font-size:13px;color:var(--muted)}.mvp .figs b{color:var(--text);font-size:16px}',
    'section,article{margin:22px 0}h2{font-size:20px;margin:0 0 10px;padding-bottom:6px;border-bottom:2px solid var(--line)}h3{font-size:17px;margin:14px 0 8px}',
    'details>summary{cursor:pointer;list-style:none}details>summary::-webkit-details-marker{display:none}details>summary h2::after{content:" ▾";color:var(--muted)}details:not([open])>summary h2::after{content:" ▸"}',
    '.toc ol{columns:2;margin:0;padding-left:20px}',
    '.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px}',
    '.card{padding:12px;border:1px solid var(--line);border-left-width:5px;border-radius:10px;background:var(--panel);break-inside:avoid}',
    '.card small{display:block;color:var(--muted);font-weight:700}.card b{display:block;font-size:24px}.card span{color:var(--muted);font-size:13px}',
    '.card.strong{border-left-color:var(--good)}.card.watch{border-left-color:var(--watch)}.card.critical{border-left-color:var(--bad)}.card.na b{color:var(--neutral)}',
    '[data-scope-block]{display:none}[data-scope-block].on{display:block}',
    'table{width:100%;border-collapse:collapse;font-size:14px}th,td{padding:7px 8px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap}',
    'th:first-child,td:first-child{text-align:left}thead th{color:var(--muted);font-size:13px}tfoot td{font-weight:800}',
    'th button{all:unset;cursor:pointer}th button:focus-visible{outline:3px solid var(--accent)}.wrap{overflow-x:auto}',
    '.na{color:var(--neutral)}.small{color:var(--neutral)}.good{color:var(--good)}.bad{color:var(--bad)}',
    '.takeaways{margin:0;padding-left:22px}.takeaways li{margin:6px 0}',
    '.bar{display:flex;height:22px;border-radius:6px;overflow:hidden;background:var(--line)}.bar i{display:block;height:100%}',
    '.origin-row{display:grid;grid-template-columns:90px 1fr 40px;gap:8px;align-items:center;margin:6px 0;font-size:13px}',
    '.legend{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:13px;color:var(--muted);margin:6px 0}.legend i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:5px;vertical-align:-1px}',
    '.strip{display:grid;grid-template-columns:repeat(6,1fr);gap:6px}.strip div{padding:8px;border:1px solid var(--line);border-radius:8px;text-align:center}.strip b{display:block;font-size:18px}',
    '.timeline{display:flex;flex-wrap:wrap;gap:3px;margin:8px 0}.timeline a{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:5px;font-size:12px;font-weight:800;text-decoration:none;color:#031a36}',
    '.timeline .point{background:var(--good)}.timeline .error{background:var(--bad)}.timeline .neutral{background:var(--neutral)}.timeline .set-sep{width:2px;background:var(--line)}',
    'tr.hl{outline:2px solid var(--accent)}.player{padding-top:6px}.player .counters{display:flex;flex-wrap:wrap;gap:6px 18px;font-weight:700}',
    '.player-nav{font-size:13px}.entries td:nth-child(n+5){text-align:left}main select{min-height:44px;padding:0 10px;border:1px solid var(--line);border-radius:10px;background:var(--panel);color:var(--text);font:inherit}',
    '@media print{:root,:root.light{--bg:#fff;--panel:#fff;--line:#c9d5e0;--text:#000;--muted:#444;--accent:#0b6f9c;--good:#127a4d;--watch:#8a6200;--bad:#b42323;--neutral:#5b6773}',
    'body{font-size:10.5pt}.toolbar,.no-print{display:none!important}main{max-width:none;padding:0}',
    '[data-scope-block]{display:none!important}[data-scope-block][data-scope=match]{display:block!important}',
    'details>summary h2::after{content:""}.cover{min-height:60vh}.toc{break-after:page}',
    'section,article{break-inside:auto}h2,h3{break-after:avoid}.card,.strip,.origin-row,figure,tr{break-inside:avoid}',
    '.player{break-before:page}#appendix{break-before:page}thead{display:table-header-group}p,li{orphans:2;widows:2}',
    '.wrap{overflow:visible}.timeline a{color:#fff}}',
    '@media (max-width:520px){.toc ol{columns:1}.cover .final{font-size:32px}}',
  ].join('\n');

  // ------------------------------------------------------------------ interaction (embedded; runs in the report)
  function reportScript() {
    var doc = document,
      root = doc.documentElement;
    root.classList.remove('no-js');
    try {
      if (localStorage.getItem('volleyLiveReportTheme') === 'light') root.classList.add('light');
    } catch (e) {
      /* no storage: dark theme */
    }
    function q(s, el) {
      return (el || doc).querySelector(s);
    }
    function qa(s, el) {
      return Array.prototype.slice.call((el || doc).querySelectorAll(s));
    }
    function scope(v) {
      qa('[data-scope-btn]').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-scope-btn') === v));
      });
      qa('[data-scope-block]').forEach(function (el) {
        el.classList.toggle('on', el.getAttribute('data-scope') === v);
      });
      var live = q('#scope-live');
      if (live) live.textContent = q('[data-scope-btn="' + v + '"]').textContent;
    }
    qa('[data-scope-btn]').forEach(function (b) {
      b.addEventListener('click', function () {
        scope(b.getAttribute('data-scope-btn'));
      });
    });
    var sel = q('#player-select');
    if (sel)
      sel.addEventListener('change', function () {
        if (sel.value) location.hash = sel.value;
      });
    var theme = q('#theme-btn');
    if (theme)
      theme.addEventListener('click', function () {
        var light = root.classList.toggle('light');
        try {
          localStorage.setItem('volleyLiveReportTheme', light ? 'light' : 'dark');
        } catch (e) {
          /* ignore */
        }
      });
    var print = q('#print-btn');
    if (print)
      print.addEventListener('click', function () {
        window.print();
      });
    // Players table: filter by position, sort by column, totals of the visible rows.
    var table = q('#players-table');
    function totals() {
      if (!table) return;
      var rows = qa('tbody tr', table).filter(function (tr) {
        return !tr.hidden;
      });
      qa('tfoot td[data-col]', table).forEach(function (td) {
        var col = +td.getAttribute('data-col'),
          s = 0;
        rows.forEach(function (tr) {
          s += +tr.children[col].getAttribute('data-v') || 0;
        });
        td.textContent = String(s);
      });
    }
    var pos = q('#position-filter');
    if (pos && table)
      pos.addEventListener('change', function () {
        qa('tbody tr', table).forEach(function (tr) {
          tr.hidden = !!pos.value && tr.getAttribute('data-position') !== pos.value;
        });
        totals();
      });
    qa('th button[data-sort]', table || doc).forEach(function (b) {
      b.addEventListener('click', function () {
        var col = +b.getAttribute('data-sort'),
          body = q('tbody', table),
          dir = b.getAttribute('data-dir') === 'desc' ? 'asc' : 'desc';
        b.setAttribute('data-dir', dir);
        qa('tr', body)
          .sort(function (x, y) {
            var a = +x.children[col].getAttribute('data-v'),
              c = +y.children[col].getAttribute('data-v');
            return dir === 'desc' ? c - a : a - c;
          })
          .forEach(function (tr) {
            body.appendChild(tr);
          });
      });
    });
    // Timeline ↔ table: a dot highlights its row.
    qa('.timeline a').forEach(function (a) {
      a.addEventListener('click', function () {
        qa('tr.hl').forEach(function (tr) {
          tr.classList.remove('hl');
        });
        var tr = doc.getElementById(a.getAttribute('href').slice(1));
        if (tr) tr.classList.add('hl');
      });
    });
    // Printing shows everything (-16): collapsed sections open first.
    window.addEventListener('beforeprint', function () {
      qa('details').forEach(function (d) {
        d.open = true;
      });
    });
    if (location.hash === '#print') setTimeout(window.print, 300);
  }

  // ------------------------------------------------------------------ blocks
  function card(t, id, kpi, statusKey, scopeId) {
    var v =
        id === 'att'
          ? signed(kpi.value)
          : id === 'runUs' || id === 'runOpp'
            ? String(kpi.value)
            : kpi.small && kpi.d
              ? kpi.n + '/' + kpi.d
              : pct(kpi.value),
      status = kpi.status && !kpi.small ? kpi.status : 'neutral',
      na = kpi.value == null || (kpi.small && id !== 'runUs' && id !== 'runOpp'),
      sub =
        kpi.d != null && id !== 'runUs' && id !== 'runOpp'
          ? id === 'att'
            ? t('fullReport.subAtt', { k: kpi.kills, e: kpi.errors, b: kpi.blocked, n: kpi.d })
            : t('fullReport.subRatio', { n: kpi.n, d: kpi.d })
          : '';
    return (
      '<div class="card ' +
      status +
      (na ? ' na' : '') +
      '" data-figure-id="' +
      esc(scopeId + '.' + id) +
      '"><small>' +
      esc(t('fullReport.' + statusKey)) +
      '</small><b>' +
      esc(v) +
      (STATUS_MARK[status] ? ' <span aria-hidden="true">' + STATUS_MARK[status] + '</span>' : '') +
      '</b><span>' +
      esc(sub) +
      (kpi.small && kpi.d ? ' · ' + esc(t('fullReport.smallSample')) : '') +
      '</span></div>'
    );
  }
  var KPI_LABEL = {
    so: 'kpiSo',
    bp: 'kpiBp',
    att: 'kpiAtt',
    kill: 'kpiKill',
    rec: 'kpiRec',
    err: 'kpiErr',
    runUs: 'kpiRunUs',
    runOpp: 'kpiRunOpp',
  };
  function cards(t, values, scopeId) {
    return (
      '<div class="cards">' +
      Object.keys(KPI_LABEL)
        .map(function (id) {
          return card(t, id, values[id], KPI_LABEL[id], scopeId);
        })
        .join('') +
      '</div>'
    );
  }
  function kpiCell(id, k) {
    if (k.value == null) return '<td class="na" data-v="">NA</td>';
    var text =
      id === 'att'
        ? signed(k.value)
        : id === 'runUs' || id === 'runOpp'
          ? String(k.value)
          : k.small
            ? k.n + '/' + k.d
            : pct(k.value);
    return '<td' + (k.small && id !== 'runUs' && id !== 'runOpp' ? ' class="small"' : '') + '>' + esc(text) + '</td>';
  }
  function takeawayText(t, x) {
    var s = x.params,
      txt =
        s.rule === 'errors'
          ? t(
              s.type === 'attack'
                ? 'summary.sugErrorsAttack'
                : s.type === 'serve'
                  ? 'summary.sugErrorsServe'
                  : 'summary.sugErrorsReception',
              { n: s.n, d: s.d, pct: s.pct }
            )
          : s.rule === 'rotation'
            ? t(x.scope === 'match' ? 'fullReport.sugRotationMatch' : 'summary.sugRotation', {
                rotation: s.rotation,
                won: s.won,
                lost: s.lost,
              })
            : s.rule === 'targeted'
              ? t('summary.sugTargeted', { player: s.number, pct: s.pct })
              : s.rule === 'run'
                ? t('summary.sugRun', { n: s.n })
                : s.rule === 'scorer'
                  ? t('summary.sugScorer', { player: s.number, pct: s.pct })
                  : t('summary.sugFallback', { player: s.number, n: s.n });
    return (x.scope === 'set' ? t('fullReport.setPrefix', { n: x.setNo }) + ' ' : '') + txt;
  }
  var COLORS = {
    K: '#2ee59d',
    S: '#18d3f0',
    B: '#7c9cff',
    E: '#9db4c8',
    W: '#c7d2dc',
    a: '#ff6b6b',
    s: '#ff9f43',
    r: '#ffc31a',
    o: '#e17055',
    k: '#b33939',
    c: '#cd6133',
    b: '#84817a',
    x: '#57606f',
  };
  function originBar(t, label, counts, keys, id) {
    var total = keys.reduce(function (a, k) {
      return a + counts[k];
    }, 0);
    return (
      '<div class="origin-row" data-figure-id="' +
      esc(id) +
      '"><span>' +
      esc(label) +
      '</span><div class="bar" role="img" aria-label="' +
      esc(
        keys
          .filter(function (k) {
            return counts[k];
          })
          .map(function (k) {
            return t('fullReport.' + 'cause_' + k) + ' ' + counts[k];
          })
          .join(', ')
      ) +
      '">' +
      keys
        .filter(function (k) {
          return counts[k];
        })
        .map(function (k) {
          return (
            '<i style="width:' +
            ((counts[k] * 100) / total).toFixed(2) +
            '%;background:' +
            COLORS[k] +
            '" title="' +
            esc(t('fullReport.' + 'cause_' + k) + ' ' + counts[k]) +
            '"></i>'
          );
        })
        .join('') +
      '</div><b>' +
      total +
      '</b></div>'
    );
  }
  function legend(t, keys) {
    return (
      '<div class="legend">' +
      keys
        .map(function (k) {
          return (
            '<span><i style="background:' + COLORS[k] + '"></i>' + esc(t('fullReport.' + 'cause_' + k)) + '</span>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function ratioCell(r) {
    if (!r.d) return '<td class="na">NA</td>';
    return '<td' + (r.small ? ' class="small"' : '') + '>' + esc(r.small ? r.n + '/' + r.d : pct(r.value)) + '</td>';
  }
  function playerName(p) {
    return '#' + p.number + (p.name ? ' ' + p.name : '');
  }
  function section(id, n, title, body) {
    return (
      '<section id="' +
      id +
      '"><details open><summary><h2>' +
      (n ? n + '. ' : '') +
      esc(title) +
      '</h2></summary>' +
      body +
      '</details></section>'
    );
  }

  function playerPage(t, model, p) {
    var tot = p.totals,
      timeline = '',
      lastSet = null;
    p.entries.forEach(function (e) {
      if (lastSet != null && e.set !== lastSet) timeline += '<span class="set-sep" aria-hidden="true"></span>';
      lastSet = e.set;
      timeline +=
        '<a class="' +
        e.outcome +
        '" href="#e-' +
        esc(p.id) +
        '-' +
        e.n +
        '" title="' +
        esc(
          t('fullReport.entryTitle', {
            set: e.set,
            rally: e.rally,
            action: t('action.' + e.action),
            score: e.scoreUs + '–' + e.scoreOpp,
          })
        ) +
        '">' +
        OUTCOME_MARK[e.outcome] +
        '</a>';
    });
    return (
      '<article class="player" id="player-' +
      esc(p.id) +
      '"><h3>' +
      esc(playerName(p)) +
      (p.position ? ' · ' + esc(p.position.toUpperCase()) : '') +
      '</h3><p class="counters" data-figure-id="player.' +
      esc(p.id) +
      '.totals">' +
      esc(t('fullReport.playerCounters', { actions: tot.actions, points: tot.points, errors: tot.errors })) +
      ' · ' +
      esc(t('fullReport.playerAttack', { n: tot.attack.n, eff: signed(tot.attack.eff) })) +
      (tot.reception.n
        ? ' · ' +
          esc(t('fullReport.playerReception', { n: tot.reception.n, good: tot.reception.good, bad: tot.reception.bad }))
        : '') +
      '</p><div class="wrap"><table><thead><tr><th>' +
      esc(t('fullReport.colSet')) +
      '</th><th>' +
      esc(t('fullReport.colActions')) +
      '</th><th>' +
      esc(t('fullReport.colPoints')) +
      '</th><th>' +
      esc(t('fullReport.colErrors')) +
      '</th></tr></thead><tbody>' +
      p.perSet
        .map(function (s) {
          return (
            '<tr><td>' +
            esc(t('fullReport.setN', { n: s.setNo })) +
            '</td><td>' +
            s.actions +
            '</td><td>' +
            s.points +
            '</td><td>' +
            s.errors +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody><tfoot><tr><td>' +
      esc(t('fullReport.total')) +
      '</td><td>' +
      tot.actions +
      '</td><td>' +
      tot.points +
      '</td><td>' +
      tot.errors +
      '</td></tr></tfoot></table></div><h4 class="meta">' +
      esc(t('fullReport.timeline')) +
      '</h4><div class="timeline" data-figure-id="player.' +
      esc(p.id) +
      '.timeline">' +
      timeline +
      '</div><div class="wrap"><table class="entries"><thead><tr><th>#</th><th>' +
      esc(t('fullReport.colSet')) +
      '</th><th>' +
      esc(t('fullReport.colRally')) +
      '</th><th>' +
      esc(t('fullReport.colScore')) +
      '</th><th>' +
      esc(t('fullReport.colAction')) +
      '</th><th>' +
      esc(t('fullReport.colResult')) +
      '</th></tr></thead><tbody>' +
      p.entries
        .map(function (e) {
          return (
            '<tr id="e-' +
            esc(p.id) +
            '-' +
            e.n +
            '"><td>' +
            e.n +
            '</td><td>' +
            e.set +
            '</td><td>' +
            e.rally +
            '</td><td>' +
            e.scoreUs +
            '–' +
            e.scoreOpp +
            '</td><td>' +
            esc(t('action.' + e.action)) +
            '</td><td class="' +
            (e.outcome === 'point' ? 'good' : e.outcome === 'error' ? 'bad' : '') +
            '">' +
            OUTCOME_MARK[e.outcome] +
            ' ' +
            esc(t('fullReport.' + 'outcome_' + e.outcome)) +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div></article>'
    );
  }

  // ------------------------------------------------------------------ document
  // The MVP block of the cover (UI-COACH-MVP-40, variant B of 2026-12-22): medal, number and name, why, and the
  // figures of the group he was chosen from; « Toute l'équipe » without figures.
  function mvpBlock(t, mvp) {
    if (!mvp) return '';
    var who = mvp.type === 'TEAM' ? t('mvp.team') : '#' + mvp.number + (mvp.name ? ' ' + mvp.name : ''),
      why =
        mvp.type === 'TEAM'
          ? t('fullReport.mvpTeamWhy')
          : t('fullReport.mvpWhy', {
              by: t(
                'fullReport.mvpBy.' +
                  (mvp.source === 'OTHER_PLAYER' ? 'OTHER' : (mvp.figures && mvp.figures.group) || 'OTHER')
              ),
            }),
      figs =
        mvp.figures && mvp.figures.items.length
          ? '<div class="figs">' +
            mvp.figures.items
              .map(function (f) {
                return '<span><b>' + esc(f.value) + '</b> ' + esc(t(f.label)) + '</span>';
              })
              .join('') +
            '</div>'
          : '';
    return (
      '<div class="mvp" data-figure-id="match.mvp"><div class="medal" aria-hidden="true">MVP</div><div><div class="who">' +
      esc(t('fullReport.mvpTitle')) +
      ' : ' +
      esc(who) +
      '</div><div class="what">' +
      esc(why) +
      '</div>' +
      figs +
      '</div></div>'
    );
  }
  function render(model, opts) {
    var t = opts.t,
      lang = opts.lang || 'fr',
      only = opts.player ? String(opts.player) : null,
      m = model.match,
      players = only
        ? model.players.filter(function (p) {
            return p.id === only;
          })
        : model.players,
      embedded = only ? Object.assign({}, model, { players: players }) : model,
      title = only
        ? t('fullReport.playerTitle', { player: players.length ? playerName(players[0]) : only })
        : t('fullReport.title'),
      head = m.us + ' – ' + m.them + ' · ' + m.date + ' · ' + m.setsWon.us + '–' + m.setsWon.them,
      foot = 'Volley Horizon ' + model.generation.appVersion + ' · ' + model.generation.logHash.slice(0, 12),
      scopes = [{ id: 'match', label: t('fullReport.scopeMatch'), values: model.kpis.match }].concat(
        model.kpis.sets.map(function (s) {
          return { id: 'set' + s.setNo, label: t('fullReport.setN', { n: s.setNo }), values: s.values };
        })
      ),
      h = '';
    // Cover (-18: no running header on page 1).
    h +=
      '<header class="cover"><p class="meta">Volley Horizon · ' +
      esc(t('fullReport.readOnly')) +
      '</p><h1>' +
      esc(title) +
      '</h1>' +
      (opts.note ? '<p class="meta note">' + esc(opts.note) + '</p>' : '') +
      '<p class="teams">' +
      esc(m.us) +
      ' <span class="meta">vs</span> ' +
      esc(m.them) +
      '</p><p class="final" data-figure-id="match.setsWon">' +
      m.setsWon.us +
      ' – ' +
      m.setsWon.them +
      '</p><p class="sets">' +
      m.sets
        .map(function (s) {
          return esc(t('fullReport.setN', { n: s.setNo })) + ' ' + s.us + '–' + s.them;
        })
        .join(' · ') +
      '</p>' +
      mvpBlock(t, model.mvp) +
      '<p class="meta">' +
      esc(m.date) +
      (m.name ? ' · ' + esc(m.name) : '') +
      (m.partial ? ' · ' + esc(t('fullReport.partial')) : '') +
      '</p></header>';
    if (!only) {
      h +=
        '<nav class="toc" aria-label="' +
        esc(t('fullReport.contents')) +
        '"><h2>' +
        esc(t('fullReport.contents')) +
        '</h2><ol>' +
        [
          ['takeaways', 'secTakeaways'],
          ['kpis', 'secKpis'],
          ['origins', 'secOrigins'],
          ['rotations', 'secRotations'],
          ['players', 'secPlayers'],
          ['player-pages', 'secPlayerPages'],
          ['events', 'secEvents'],
          ['appendix', 'secAppendix'],
        ]
          .map(function (x) {
            return '<li><a href="#' + x[0] + '">' + esc(t('fullReport.' + x[1])) + '</a></li>';
          })
          .join('') +
        '</ol></nav>';
      // 1. Takeaways.
      h += section(
        'takeaways',
        1,
        t('fullReport.secTakeaways'),
        model.takeaways.length
          ? '<ol class="takeaways">' +
              model.takeaways
                .map(function (x) {
                  return '<li>' + esc(takeawayText(t, x)) + '</li>';
                })
                .join('') +
              '</ol>'
          : '<p class="meta">' + esc(t('fullReport.noTakeaway')) + '</p>'
      );
      // 2. Indicators: cards for the chosen scope, then the table by set.
      h += section(
        'kpis',
        2,
        t('fullReport.secKpis'),
        scopes
          .map(function (s) {
            return (
              '<div data-scope-block data-scope="' +
              s.id +
              '" class="' +
              (s.id === 'match' ? 'on' : '') +
              '"><h3>' +
              esc(s.label) +
              '</h3>' +
              cards(t, s.values, s.id) +
              '</div>'
            );
          })
          .join('') +
          '<h3>' +
          esc(t('fullReport.bySet')) +
          '</h3><div class="wrap"><table><thead><tr><th>' +
          esc(t('fullReport.colIndicator')) +
          '</th>' +
          scopes
            .map(function (s) {
              return '<th>' + esc(s.label) + '</th>';
            })
            .join('') +
          '</tr></thead><tbody>' +
          Object.keys(KPI_LABEL)
            .map(function (id) {
              return (
                '<tr><td>' +
                esc(t('fullReport.' + KPI_LABEL[id])) +
                '</td>' +
                scopes
                  .map(function (s) {
                    return kpiCell(id, s.values[id]);
                  })
                  .join('') +
                '</tr>'
              );
            })
            .join('') +
          '</tbody></table></div>'
      );
      // 3. Origin of the points.
      h += section(
        'origins',
        3,
        t('fullReport.secOrigins'),
        '<h3>' +
          esc(t('fullReport.pointsWon')) +
          '</h3>' +
          legend(t, WON) +
          originBar(t, t('fullReport.scopeMatch'), model.origins.match.won, WON, 'origins.match.won') +
          model.origins.sets
            .map(function (s) {
              return originBar(t, t('fullReport.setN', { n: s.setNo }), s.won, WON, 'origins.set' + s.setNo + '.won');
            })
            .join('') +
          '<h3>' +
          esc(t('fullReport.pointsLost')) +
          '</h3>' +
          legend(t, LOST) +
          originBar(t, t('fullReport.scopeMatch'), model.origins.match.lost, LOST, 'origins.match.lost') +
          model.origins.sets
            .map(function (s) {
              return originBar(
                t,
                t('fullReport.setN', { n: s.setNo }),
                s.lost,
                LOST,
                'origins.set' + s.setNo + '.lost'
              );
            })
            .join('')
      );
      // 4. Rotations.
      h += section(
        'rotations',
        4,
        t('fullReport.secRotations'),
        '<div class="strip" data-figure-id="rotations.strip">' +
          model.rotations
            .map(function (r) {
              return (
                '<div><small>P' +
                r.rotation +
                '</small><b class="' +
                (r.net > 0 ? 'good' : r.net < 0 ? 'bad' : '') +
                '">' +
                (r.net > 0 ? '+' : r.net < 0 ? '−' : '') +
                Math.abs(r.net) +
                '</b></div>'
              );
            })
            .join('') +
          '</div><div class="wrap"><table><thead><tr><th>' +
          esc(t('fullReport.colRotation')) +
          '</th><th>' +
          esc(t('fullReport.colWon')) +
          '</th><th>' +
          esc(t('fullReport.colLost')) +
          '</th><th>' +
          esc(t('fullReport.colNet')) +
          '</th><th>' +
          esc(t('fullReport.kpiSo')) +
          '</th><th>' +
          esc(t('fullReport.kpiBp')) +
          '</th></tr></thead><tbody>' +
          model.rotations
            .map(function (r) {
              return (
                '<tr><td>P' +
                r.rotation +
                '</td><td>' +
                r.won +
                '</td><td>' +
                r.lost +
                '</td><td>' +
                (r.net > 0 ? '+' : '') +
                r.net +
                '</td>' +
                ratioCell(r.so) +
                ratioCell(r.bp) +
                '</tr>'
              );
            })
            .join('') +
          '</tbody></table></div>'
      );
      // 5. Players.
      var positions = [];
      players.forEach(function (p) {
        if (p.position && positions.indexOf(p.position) < 0) positions.push(p.position);
      });
      var cols = [
        ['colPoints', 'points'],
        ['colKills', 'kills'],
        ['colAces', 'aces'],
        ['colBlocks', 'blocks'],
        ['colErrors', 'errors'],
        ['colAttempts', 'attempts'],
      ];
      h += section(
        'players',
        5,
        t('fullReport.secPlayers'),
        '<p class="no-print"><label>' +
          esc(t('fullReport.filterPosition')) +
          ' <select id="position-filter"><option value="">' +
          esc(t('fullReport.allPositions')) +
          '</option>' +
          positions
            .map(function (p) {
              return '<option value="' + esc(p) + '">' + esc(p.toUpperCase()) + '</option>';
            })
            .join('') +
          '</select></label></p><div class="wrap"><table id="players-table" data-figure-id="players.table"><thead><tr><th>' +
          esc(t('fullReport.colPlayer')) +
          '</th><th>' +
          esc(t('fullReport.colPosition')) +
          '</th>' +
          cols
            .map(function (c, i) {
              return (
                '<th><button type="button" data-sort="' +
                (i + 2) +
                '">' +
                esc(t('fullReport.' + c[0])) +
                '</button></th>'
              );
            })
            .join('') +
          '<th>' +
          esc(t('fullReport.kpiAtt')) +
          '</th><th>' +
          esc(t('fullReport.colReception')) +
          '</th></tr></thead><tbody>' +
          players
            .map(function (p) {
              var tt = p.totals,
                vals = {
                  points: tt.points,
                  kills: tt.kills,
                  aces: tt.aces,
                  blocks: tt.blocks,
                  errors: tt.errors,
                  attempts: tt.attack.n,
                };
              return (
                '<tr data-position="' +
                esc(p.position) +
                '"><td><a href="#player-' +
                esc(p.id) +
                '">' +
                esc(playerName(p)) +
                '</a></td><td>' +
                esc(p.position.toUpperCase()) +
                '</td>' +
                cols
                  .map(function (c) {
                    return '<td data-v="' + vals[c[1]] + '">' + vals[c[1]] + '</td>';
                  })
                  .join('') +
                '<td class="' +
                (tt.attack.n < model.settings.minSample ? 'small' : '') +
                '">' +
                esc(signed(tt.attack.eff)) +
                '</td><td>' +
                esc(tt.reception.n ? tt.reception.n + ' · ' + tt.reception.good + '✓ ' + tt.reception.bad + '✕' : '—') +
                '</td></tr>'
              );
            })
            .join('') +
          '</tbody><tfoot><tr><td>' +
          esc(t('fullReport.total')) +
          '</td><td></td>' +
          cols
            .map(function (c, i) {
              var s = players.reduce(function (a, p) {
                return a + (c[1] === 'attempts' ? p.totals.attack.n : p.totals[c[1]]);
              }, 0);
              return '<td data-col="' + (i + 2) + '">' + s + '</td>';
            })
            .join('') +
          '<td></td><td></td></tr></tfoot></table></div>'
      );
    }
    // 6. Player pages.
    h += section(
      'player-pages',
      only ? 0 : 6,
      t('fullReport.secPlayerPages'),
      players
        .map(function (p) {
          return playerPage(t, model, p);
        })
        .join('')
    );
    if (!only) {
      // 7. Substitutions and timeouts.
      var ev = model.events;
      h += section(
        'events',
        7,
        t('fullReport.secEvents'),
        ev.subs.length || ev.timeouts.length
          ? '<div class="wrap"><table><thead><tr><th>' +
              esc(t('fullReport.colSet')) +
              '</th><th>' +
              esc(t('fullReport.colRally')) +
              '</th><th>' +
              esc(t('fullReport.colEvent')) +
              '</th></tr></thead><tbody>' +
              ev.subs
                .map(function (s) {
                  return { set: s.set, at: s.afterRally, text: t('fullReport.sub', { out: s.out, inn: s['in'] }) };
                })
                .concat(
                  ev.timeouts.map(function (x) {
                    return {
                      set: x.set,
                      at: x.afterRally,
                      text: x.team === 'US' ? t('fullReport.timeoutUs') : t('fullReport.timeoutOpp'),
                    };
                  })
                )
                .sort(function (a, b) {
                  return a.set - b.set || a.at - b.at;
                })
                .map(function (x) {
                  return '<tr><td>' + x.set + '</td><td>' + x.at + '</td><td>' + esc(x.text) + '</td></tr>';
                })
                .join('') +
              '</tbody></table></div>'
          : '<p class="meta">' + esc(t('fullReport.noEvent')) + '</p>'
      );
    }
    // Appendix: definitions, data quality, generation.
    var dq = model.dataQuality,
      g = model.generation;
    h +=
      '<section id="appendix"><h2>' +
      esc(t('fullReport.secAppendix')) +
      '</h2>' +
      (only
        ? ''
        : '<h3>' +
          esc(t('fullReport.definitions')) +
          '</h3><div class="wrap"><table><tbody>' +
          model.definitions
            .map(function (d) {
              return (
                '<tr><td>' +
                esc(t(d.label)) +
                '</td><td style="white-space:normal;text-align:left">' +
                esc(t(d.formula)) +
                (d.minSample ? ' ' + esc(t('fullReport.minSample', { n: d.minSample })) : '') +
                '</td></tr>'
              );
            })
            .join('') +
          '</tbody></table></div><h3>' +
          esc(t('fullReport.dataQuality')) +
          '</h3><div class="wrap"><table><tbody>' +
          [
            ['dqEntries', dq.entries],
            ['dqUsed', dq.used],
            ['dqPending', dq.excluded.pending],
            ['dqInvalid', dq.excluded.invalid],
            ['dqMissingScore', dq.missingScore],
            ['dqMissingRotation', dq.missingRotation],
            ['dqRallyEnds', dq.rallyEnds],
            ['dqOpponent', dq.opponentData],
          ]
            .map(function (x) {
              return '<tr><td>' + esc(t('fullReport.' + x[0])) + '</td><td>' + x[1] + '</td></tr>';
            })
            .join('') +
          '</tbody></table></div>') +
      '<h3>' +
      esc(t('fullReport.generation')) +
      '</h3><p class="meta">' +
      esc(t('fullReport.generationLine', { id: g.id, time: g.timestamp, version: g.appVersion })) +
      '<br>' +
      esc(t('fullReport.hashLine', { hash: g.logHash, settings: g.settingsHash })) +
      '</p><p class="meta">' +
      esc(t('fullReport.privacy')) +
      '</p></section>';

    var toolbar =
      '<div class="toolbar" role="toolbar" aria-label="' +
      esc(t('fullReport.tools')) +
      '">' +
      (only
        ? ''
        : scopes
            .map(function (s) {
              return (
                '<button type="button" data-scope-btn="' +
                s.id +
                '" aria-pressed="' +
                (s.id === 'match') +
                '">' +
                esc(s.label) +
                '</button>'
              );
            })
            .join('') +
          '<span id="scope-live" class="meta" aria-live="polite" style="position:absolute;left:-9999px"></span><select id="player-select" aria-label="' +
          esc(t('fullReport.choosePlayer')) +
          '"><option value="">' +
          esc(t('fullReport.choosePlayer')) +
          '</option>' +
          players
            .map(function (p) {
              return '<option value="#player-' + esc(p.id) + '">' + esc(playerName(p)) + '</option>';
            })
            .join('') +
          '</select>') +
      '<span class="sp"></span><button type="button" id="theme-btn">' +
      esc(t('fullReport.theme')) +
      '</button><button type="button" id="print-btn">' +
      esc(t('fullReport.print')) +
      '</button></div>';

    return (
      '<!doctype html><html lang="' +
      esc(lang) +
      '" class="no-js"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
      "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'\">" +
      '<meta name="generator" content="Volley Horizon ' +
      esc(g.appVersion) +
      '"><meta name="volleylive-report" content="' +
      esc(g.id + ' ' + g.logHash) +
      '"><title>' +
      esc(title + ' · ' + m.us + ' – ' + m.them) +
      '</title><style id="report-css">' +
      CSS +
      pageCss(t('fullReport.runningHead') + ' · ' + head, foot, t('fullReport.pageOf')) +
      '</style></head><body>' +
      toolbar +
      '<main id="report-root">' +
      h +
      '</main><script type="application/json" id="report-model">' +
      safeJson(embedded) +
      '</script><script id="report-js">(' +
      reportScript.toString() +
      ')();</script></body></html>'
    );
  }
  // Running header and footer of the printed pages (-18): page 1 (cover) has no header. Margin boxes are ignored by
  // engines that do not support them; the contents links then stay without page numbers.
  function pageCss(head, foot, pageWord) {
    var box = 'font-size:9pt;color:#555';
    return (
      '@page{size:A4;margin:12mm;@top-center{content:"' +
      cssString(head) +
      '";' +
      box +
      '}@bottom-left{content:"' +
      cssString(foot) +
      '";' +
      box +
      '}@bottom-right{content:"' +
      cssString(pageWord) +
      ' " counter(page) " / " counter(pages);' +
      box +
      '}}@page:first{@top-center{content:none}}'
    );
  }
  function cssString(s) {
    return String(s)
      .replace(/[\\"]/g, '\\$&')
      .replace(/[\n\r<>]/g, ' ');
  }
  // File names (§6): VolleyHorizon_Report_<date>_<us>_vs_<them>.html, characters A–Z a–z 0–9 _ -.
  function fileName(model, player, ext) {
    var clean = function (s) {
        return String(s || '')
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/\s+/g, '_')
          .replace(/[^A-Za-z0-9_-]/g, '');
      },
      m = model.match,
      date = clean(String(m.date).slice(0, 10)),
      name = player
        ? 'VolleyHorizon_Player_' + date + '_' + clean(player.number) + '_' + clean(player.name)
        : 'VolleyHorizon_Report_' + date + '_' + clean(m.us) + '_vs_' + clean(m.them);
    return name.replace(/_+/g, '_').replace(/_$/, '').slice(0, 120) + '.' + (ext || 'html');
  }

  window.VolleyReportHtml = { render: render, fileName: fileName, esc: esc, safeJson: safeJson };
})();
