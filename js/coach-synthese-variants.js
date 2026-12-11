/* VolleyLive Coach View — PREVIEW (removable): four proposals for a single « Synthèse » page, replacing « Vue coach » and
   « Synthèse ». Tabs « Syn A » to « Syn D » (js/coach-nav.js) open the Synthèse (C.view 'set-summary', C.synVariant) and this
   file recomposes it with the blocks of the Vue coach. Nothing is stored. Delete this file, css/coach-synthese-variants.css,
   their two lines in index.html / sw.js and the « synVariant » lines of js/coach-nav.js and coach.js once a proposal is chosen. */
(function () {
  'use strict';
  var P = window.VolleyCoachParts;
  if (!P || !P.renderSetSummary || !P.renderOverview) return;
  var C = P.C,
    content = P.content;
  var original = P.renderSetSummary;
  var VIEWS = [
    ['ecart', 'Écart'],
    ['causes', 'Causes'],
    ['rotations', 'Rotations'],
    ['joueurs', 'Joueurs'],
    ['pistes', 'Pistes'],
  ];

  // The blocks of the Vue coach, drawn for the set in progress by its own renderer.
  function overviewParts() {
    var view = C.view;
    P.renderOverview();
    var g = function (s) {
        var n = content.querySelector('.ov-page > ' + s);
        return n ? n.outerHTML : '';
      },
      parts = {
        top: g('.ov-top'),
        story: g('.ov-story'),
        points: g('.ov-points'),
        gauges: g('.ov-gauges'),
        two: g('.ov-two'),
      };
    C.view = view;
    return parts;
  }
  function el(html, cls) {
    var d = document.createElement('div');
    d.className = cls || 'ov-page ov-embed';
    d.innerHTML = html;
    return d;
  }
  function q(s) {
    return content.querySelector('.ss-view ' + s);
  }
  function drop(s) {
    var n = q(s);
    if (n) n.remove();
  }
  // The shortcut bar of the Synthèse, rebuilt for the sections that exist on the proposal.
  function jumps(items) {
    drop('.coach-jumps');
    P.jumpBar(items);
  }

  function variantA(parts) {
    var ind = el(parts.top + parts.gauges);
    ind.classList.add('syn-ind');
    q('.ss-banner').replaceWith(ind);
    drop('.ss-kpis');
    var pts = el(parts.points + parts.two);
    pts.classList.add('syn-pts');
    q('.ss-causes').replaceWith(pts);
    jumps([
      ['.syn-ind', 'Indicateurs'],
      ['.ss-gap', 'Écart'],
      ['.syn-pts', 'Causes'],
      ['.ss-findings-title', 'Constats'],
      ['.ss-rotations', 'Rotations'],
      ['.ss-players', 'Joueurs'],
      ['.ss-leads-title', 'Pistes'],
    ]);
  }
  function variantB(parts) {
    var full = el(parts.top + parts.story + parts.points + parts.gauges + parts.two);
    full.classList.add('syn-full');
    q('.ss-banner').replaceWith(full);
    drop('.ss-kpis');
    jumps([
      ['.ss-gap', 'Écart'],
      ['.ss-causes', 'Causes'],
      ['.ss-findings-title', 'Constats'],
      ['.ss-rotations', 'Rotations'],
      ['.ss-players', 'Joueurs'],
      ['.ss-leads-title', 'Pistes'],
    ]);
    var nav = q('.coach-jumps');
    if (nav) full.after(nav);
    // The first screen takes the height left under the tab bar.
    var top = full.getBoundingClientRect().top - P.screen.getBoundingClientRect().top + P.screen.scrollTop;
    full.style.height = Math.max(520, P.screen.clientHeight - top - 12) + 'px';
  }
  function variantC(parts) {
    var head = q('.coach-heading-row'),
      grid = document.createElement('div'),
      left = document.createElement('aside'),
      right = document.createElement('div');
    grid.className = 'syn-c';
    left.className = 'syn-c-left';
    right.className = 'syn-c-right';
    left.appendChild(el(parts.top));
    left.appendChild(el(parts.gauges));
    head.after(grid);
    grid.appendChild(left);
    grid.appendChild(right);
    var story = el(parts.story + parts.points + parts.two);
    story.classList.add('syn-c-top');
    right.appendChild(story);
    ['.ss-banner', '.ss-kpis', '.ss-gap', '.ss-causes'].forEach(drop);
    [
      '.ss-findings-title',
      '.ss-findings',
      '.ss-rotations',
      '.ss-awards',
      '.ss-players',
      '.ss-leads-title',
      '.ss-leads',
      '.ss-actions',
    ].forEach(function (s) {
      var n = q(s);
      if (n) right.appendChild(n);
    });
    jumps([
      ['.syn-c-top', 'Écart'],
      ['.ss-findings-title', 'Constats'],
      ['.ss-rotations', 'Rotations'],
      ['.ss-players', 'Joueurs'],
      ['.ss-leads-title', 'Pistes'],
    ]);
    var nav = q('.coach-jumps');
    if (nav) right.insertBefore(nav, story);
  }
  function variantD(parts) {
    var head = q('.coach-heading-row'),
      band = document.createElement('div'),
      holder = document.createElement('div'),
      nav = document.createElement('nav'),
      kpis = Array.prototype.slice.call(q('.ss-kpis').children),
      kp = document.createElement('section');
    if (!C.synView) C.synView = 'ecart';
    band.className = 'syn-d-band';
    band.innerHTML = '<div class="ov-page">' + parts.top + '</div><div class="ov-page">' + parts.gauges + '</div>';
    kp.className = 'ss-kpis';
    kpis.slice(2).forEach(function (k) {
      kp.appendChild(k);
    });
    function view(id, nodes, html) {
      var d = document.createElement('div');
      d.className = 'syn-d-view';
      d.dataset.synPane = id;
      if (html) d.innerHTML = html;
      nodes.forEach(function (n) {
        if (n) d.appendChild(n);
      });
      holder.appendChild(d);
    }
    view(
      'ecart',
      [],
      '<div class="syn-d-grid"><div>' +
        parts.story +
        '</div><div class="syn-d-col"><div class="ov-page">' +
        parts.points +
        '</div><div class="ov-page">' +
        parts.two +
        '</div></div></div>'
    );
    view('causes', [kp, q('.ss-findings-title'), q('.ss-findings')]);
    view('rotations', [q('.ss-rotations'), q('.ss-awards')]);
    view('joueurs', [q('.ss-players')]);
    view('pistes', [q('.ss-leads-title'), q('.ss-leads'), q('.ss-actions')]);
    ['.ss-banner', '.ss-kpis', '.ss-gap', '.ss-causes'].forEach(drop);
    drop('.coach-jumps');
    nav.className = 'syn-d-nav';
    nav.innerHTML = VIEWS.map(function (x) {
      return '<button type="button" data-syn-view="' + x[0] + '">' + x[1] + '</button>';
    }).join('');
    head.after(band);
    band.after(nav);
    nav.after(holder);
    showView(C.synView);
  }
  function showView(id) {
    C.synView = id;
    Array.prototype.forEach.call(content.querySelectorAll('.syn-d-view'), function (v) {
      v.classList.toggle('on', v.dataset.synPane === id);
    });
    Array.prototype.forEach.call(content.querySelectorAll('[data-syn-view]'), function (b) {
      b.classList.toggle('active', b.dataset.synView === id);
    });
  }
  content.addEventListener('click', function (e) {
    var b = e.target.closest('[data-syn-view]');
    if (b) showView(b.dataset.synView);
  });

  P.renderSetSummary = function () {
    var variant = C.synVariant || 'A',
      parts = overviewParts();
    original();
    var view = content.querySelector('.ss-view');
    // « Pas de moment » (no completed set) or a data problem: the plain Synthèse stays.
    if (!view || !view.querySelector('.ss-banner') || !parts.top) return;
    view.classList.add('syn-' + variant.toLowerCase() + '-page');
    try {
      ({ A: variantA, B: variantB, C: variantC, D: variantD })[variant](parts);
    } catch (err) {
      /* the plain Synthèse stays on screen */
    }
  };
})();
