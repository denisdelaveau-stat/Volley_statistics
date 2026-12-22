/* VolleyLive — « MVP du match »: the coach's post-match choice (variant A, three columns), shown in a modal dialog.
   Spec: docs/specs/UI-COACH-MVP.md.

   Reads the live match (statistics/adapter.js fromLocalStorage), ranks with js/match-mvp-model.js and saves through
   the capture (window.VolleyCapture.setMvp), so the decision lives in the match and syncs with it.

     VolleyMvp.open({ after }) — opens the dialog; `after` runs once the coach confirmed or chose « Passer »
     VolleyMvp.close()          — closes it without saving (« Retour ») */
(function () {
  'use strict';
  var t = window.VolleyI18n.t;
  var ROLE = { setter: 'S', oh: 'OH', mb: 'MB', opp: 'OPP', libero: 'L' };
  var dialog = null,
    state = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function roleText(position) {
    var code = ROLE[String(position || '').toLowerCase()];
    return code ? t('player.roleLong.' + code) : '';
  }
  function liveRaw() {
    try {
      return window.VolleyStatsAdapter.fromLocalStorage(localStorage);
    } catch (error) {
      return null;
    }
  }
  function coachData(raw) {
    try {
      return window.VolleyStatsAdapter.toCoachData(raw);
    } catch (error) {
      return null;
    }
  }
  function context(raw) {
    var m = raw.match,
      su = window.VolleySets ? window.VolleySets.summary(m, raw.events || []) : null,
      us = (m.team && m.team.name) || t('common.teamA'),
      them = (m.opponent && m.opponent.name) || t('common.teamB');
    return {
      us: us,
      line: su ? us + ' ' + su.wonA + ' – ' + su.wonB + ' ' + them : us + ' – ' + them,
      sets: su
        ? su.sets
            .filter(function (s) {
              return s.a || s.b;
            })
            .map(function (s) {
              return s.a + '-' + s.b;
            })
            .join(' · ')
        : '',
    };
  }

  function metric(value, label) {
    return '<span class="mvp-metric"><b>' + esc(value) + '</b><small>' + esc(label) + '</small></span>';
  }
  function pct(v) {
    return v == null ? 'NA' : v + ' %';
  }
  function figuresHtml(group, f) {
    if (!f) return '';
    if (group === 'ATTACKER')
      return (
        metric(pct(f.attackEfficiency), t('mvp.mEfficiency')) +
        metric(f.kills, t('mvp.mPoints')) +
        metric(f.attacks, t('mvp.mAttacks'))
      );
    if (group === 'DEFENDER')
      return (
        metric(f.kept, t('mvp.mKept')) +
        metric(pct(f.defenceRate), t('mvp.mRate')) +
        metric(f.defences, t('mvp.mDefences'))
      );
    if (group === 'SETTER')
      return metric(pct(f.attackOnSets), t('mvp.mOnSets')) + metric(f.setterAttacks, t('mvp.mAttacks'));
    return (
      metric(pct(f.attackEfficiency), t('mvp.mAttack')) +
      metric(f.kills, t('mvp.mPoints')) +
      metric(pct(f.defenceRate), t('mvp.mDefence'))
    );
  }
  function whyText(group, f) {
    if (group === 'ATTACKER') return t('mvp.whyAttacker', { points: f.kills, errors: f.attackErrors });
    if (group === 'DEFENDER') return t('mvp.whyDefender', { kept: f.kept, total: f.defences });
    if (group === 'SETTER') return t('mvp.whySetter', { value: pct(f.attackOnSets) });
    return t('mvp.whyFocus');
  }
  function selected(sel, key) {
    return !!sel && sel.key === key;
  }
  function playerCard(group, p, sel) {
    var on = !!sel && sel.type === 'PLAYER' && sel.number === p.number,
      also = (p.also || [])
        .map(function (g) {
          return t('mvp.also.' + g);
        })
        .join(' · ');
    return (
      '<button type="button" class="mvp-card" role="radio" aria-checked="' +
      on +
      '" data-mvp-player="' +
      p.number +
      '" data-mvp-group="' +
      group +
      '"><span class="mvp-check" aria-hidden="true">✓</span><span class="mvp-who"><span class="mvp-num">' +
      p.number +
      '</span><span class="mvp-id"><span class="mvp-name">' +
      esc(p.name || '#' + p.number) +
      '</span><span class="mvp-pos">' +
      esc(roleText(p.position)) +
      '</span></span></span><span class="mvp-metrics">' +
      figuresHtml(group, p.figures) +
      '</span><span class="mvp-why">' +
      esc(p.figures ? whyText(group, p.figures) : '') +
      '</span>' +
      (also ? '<span class="mvp-also">' + esc(also) + '</span>' : '') +
      '</button>'
    );
  }
  function altCard(id, icon, title, sub, sel) {
    return (
      '<button type="button" class="mvp-card mvp-alt" role="radio" aria-checked="' +
      selected(sel, id) +
      '" data-mvp-alt="' +
      id +
      '"><span class="mvp-check" aria-hidden="true">✓</span><span class="mvp-who"><span class="mvp-num mvp-icon" aria-hidden="true">' +
      icon +
      '</span><span class="mvp-id"><span class="mvp-name">' +
      esc(title) +
      '</span><span class="mvp-pos">' +
      esc(sub) +
      '</span></span></span></button>'
    );
  }
  function suggestionsHtml(o, sel) {
    if (o.mode === 'SCORE') return '<p class="mvp-context">' + esc(t('mvp.contextScore')) + '</p>';
    if (o.mode === 'PLAYER') {
      if (!o.focus) return '<p class="mvp-context">' + esc(t('mvp.contextPlayerNone')) + '</p>';
      return (
        '<p class="mvp-context">' +
        esc(t('mvp.contextPlayer', { number: o.focus.number, name: o.focus.name })) +
        '</p><div class="mvp-focus">' +
        playerCard('FOCUS', o.focus, sel) +
        '</div>'
      );
    }
    var lim = o.limits || {};
    return (
      '<div class="mvp-cols">' +
      o.groups
        .map(function (g) {
          var rule = t('mvp.rule.' + g.id, { attacks: lim.attacks, defences: lim.defences, setter: lim.setterAttacks });
          return (
            '<section class="mvp-col" aria-labelledby="mvpG' +
            g.id +
            '"><h3 class="mvp-group" id="mvpG' +
            g.id +
            '">' +
            esc(t('mvp.group.' + g.id)) +
            '</h3>' +
            (g.enough
              ? g.items
                  .map(function (p) {
                    return playerCard(g.id, p, sel);
                  })
                  .join('')
              : '<p class="mvp-empty">' + esc(t('mvp.notEnough', { rule: rule })) + '</p>') +
            '<p class="mvp-rule">' +
            esc(rule) +
            '</p></section>'
          );
        })
        .join('') +
      '</div>'
    );
  }
  function selectionText(sel) {
    if (!sel) return t('mvp.selNone');
    if (sel.type === 'TEAM') return t('mvp.selTeam', { team: state.ctx.us });
    if (sel.type === 'NONE') return t('mvp.selNoMvp');
    return t('mvp.selPlayer', { number: sel.number, name: sel.name || '' });
  }
  function otherSub(sel) {
    if (sel && sel.key === 'OTHER') return t('mvp.otherChosen', { number: sel.number, name: sel.name || '' });
    return t('mvp.otherHint');
  }
  function render() {
    var o = state.options,
      sel = state.sel,
      h =
        '<div class="mvp-sheet"><header class="mvp-head"><div><h2 id="mvpTitle">' +
        esc(t('mvp.title')) +
        '</h2><p>' +
        esc(o.mode === 'FULL' ? t('mvp.subtitle') : t('mvp.subtitleManual')) +
        '</p></div><div class="mvp-ctx"><b>' +
        esc(state.ctx.line) +
        '</b><small>' +
        esc(state.ctx.sets) +
        '</small></div></header><div class="mvp-body" role="radiogroup" aria-labelledby="mvpTitle">' +
        suggestionsHtml(o, sel) +
        '<h3 class="mvp-group">' +
        esc(t('mvp.others')) +
        '</h3><div class="mvp-alts">' +
        (o.roster.length ? altCard('OTHER', '☰', t('mvp.other'), otherSub(sel), sel) : '') +
        altCard('TEAM', '★', t('mvp.team'), t('mvp.teamHint', { team: state.ctx.us }), sel) +
        altCard('NONE', '∅', t('mvp.none'), t('mvp.noneHint'), sel) +
        '</div>' +
        (state.error ? '<p class="mvp-error" role="alert">' + esc(state.error) + '</p>' : '') +
        '</div><footer class="mvp-foot"><button type="button" class="mvp-btn" data-mvp-back>‹ ' +
        esc(t('mvp.back')) +
        '</button><span class="mvp-sel" aria-live="polite">' +
        esc(selectionText(sel)) +
        '</span><button type="button" class="mvp-btn" data-mvp-skip>' +
        esc(t('mvp.skip')) +
        '</button><button type="button" class="mvp-btn mvp-primary" data-mvp-confirm' +
        (sel ? '' : ' disabled') +
        '>' +
        esc(t('mvp.confirm')) +
        '</button></footer>' +
        (state.picker ? pickerHtml() : '') +
        '</div>';
    dialog.innerHTML = h;
  }
  function pickerHtml() {
    var q = String(state.query || '').toLowerCase(),
      list = state.options.roster.filter(function (r) {
        return !q || (r.name + ' ' + r.number).toLowerCase().indexOf(q) >= 0;
      });
    return (
      '<div class="mvp-picker" role="group" aria-labelledby="mvpPickTitle"><div class="mvp-picker-box"><h3 id="mvpPickTitle">' +
      esc(t('mvp.pickTitle', { team: state.ctx.us })) +
      '</h3><input type="search" id="mvpPickQuery" autocomplete="off" aria-label="' +
      esc(t('mvp.pickSearch')) +
      '" placeholder="' +
      esc(t('mvp.pickSearch')) +
      '" value="' +
      esc(state.query || '') +
      '"><ul class="mvp-pick-list">' +
      (list.length
        ? list
            .map(function (r) {
              return (
                '<li><button type="button" data-mvp-pick="' +
                r.number +
                '"><span class="mvp-num">' +
                r.number +
                '</span><span class="mvp-id"><span class="mvp-name">' +
                esc(r.name || '#' + r.number) +
                '</span><span class="mvp-pos">' +
                esc(roleText(r.position)) +
                '</span></span></button></li>'
              );
            })
            .join('')
        : '<li class="mvp-empty">' + esc(t('mvp.pickNone')) + '</li>') +
      '</ul><button type="button" class="mvp-btn" data-mvp-pick-cancel>' +
      esc(t('mvp.pickCancel')) +
      '</button></div></div>'
    );
  }
  function nameOf(number) {
    var p = state.options.roster.filter(function (r) {
      return r.number === number;
    })[0];
    return p ? p.name : '';
  }
  function fromSaved(mvp) {
    if (!mvp) return null;
    if (mvp.type === 'TEAM') return { type: 'TEAM', key: 'TEAM' };
    if (mvp.type === 'NONE') return { type: 'NONE', key: 'NONE' };
    if (mvp.type === 'PLAYER')
      return {
        type: 'PLAYER',
        key: mvp.source === 'OTHER_PLAYER' ? 'OTHER' : 'P' + mvp.number,
        number: Number(mvp.number),
        name: mvp.name || '',
        source: mvp.source,
        group: mvp.group,
      };
    return null;
  }
  function focusCurrent(selector) {
    var el = dialog.querySelector(selector);
    if (el) el.focus();
  }

  function finish(saved) {
    var after = state && state.after;
    close();
    if (typeof after === 'function') after(saved);
  }
  function confirm() {
    var sel = state.sel,
      cap = window.VolleyCapture;
    if (!sel || state.saving) return;
    var mvp = window.VolleyMvpModel.decide(
      sel.type === 'PLAYER' ? { type: 'PLAYER', number: sel.number, source: sel.source, group: sel.group } : sel,
      state.saved,
      new Date().toISOString(),
      state.options.roster
    );
    if (!mvp || !cap || typeof cap.setMvp !== 'function') {
      state.error = t('mvp.saveError');
      render();
      return;
    }
    state.saving = true;
    try {
      cap.setMvp(mvp);
    } catch (error) {
      state.saving = false;
      state.error = t('mvp.saveError');
      render();
      return;
    }
    finish(mvp);
  }

  function onClick(e) {
    var b = e.target.closest('button');
    if (!b || !dialog.contains(b)) return;
    if (b.hasAttribute('data-mvp-back')) return close();
    if (b.hasAttribute('data-mvp-skip')) return finish(null);
    if (b.hasAttribute('data-mvp-confirm')) return confirm();
    if (b.hasAttribute('data-mvp-pick-cancel')) {
      state.picker = false;
      render();
      return focusCurrent('[data-mvp-alt="OTHER"]');
    }
    if (b.dataset.mvpPick) {
      var n = Number(b.dataset.mvpPick);
      state.sel = { type: 'PLAYER', key: 'OTHER', number: n, name: nameOf(n), source: 'OTHER_PLAYER', group: null };
      state.picker = false;
      state.error = '';
      render();
      return focusCurrent('[data-mvp-alt="OTHER"]');
    }
    if (b.dataset.mvpAlt === 'OTHER') {
      state.picker = true;
      state.query = '';
      render();
      return focusCurrent('#mvpPickQuery');
    }
    if (b.dataset.mvpAlt) state.sel = { type: b.dataset.mvpAlt, key: b.dataset.mvpAlt };
    else if (b.dataset.mvpPlayer) {
      var num = Number(b.dataset.mvpPlayer),
        group = b.dataset.mvpGroup;
      state.sel = {
        type: 'PLAYER',
        key: 'P' + num,
        number: num,
        name: nameOf(num),
        source: 'RECOMMENDED',
        group: group === 'FOCUS' ? null : group,
      };
    } else return;
    state.error = '';
    var sel = b.dataset.mvpAlt
      ? '[data-mvp-alt="' + b.dataset.mvpAlt + '"]'
      : '[data-mvp-player="' + b.dataset.mvpPlayer + '"][data-mvp-group="' + b.dataset.mvpGroup + '"]';
    render();
    focusCurrent(sel);
  }
  function onInput(e) {
    if (e.target.id !== 'mvpPickQuery') return;
    state.query = e.target.value;
    var pos = e.target.selectionStart;
    render();
    var q = dialog.querySelector('#mvpPickQuery');
    if (q) {
      q.focus();
      try {
        q.setSelectionRange(pos, pos);
      } catch (error) {
        /* search inputs may refuse a selection */
      }
    }
  }
  function ensureDialog() {
    if (dialog) return dialog;
    dialog = document.createElement('dialog');
    dialog.id = 'mvpDialog';
    dialog.className = 'mvp-dialog';
    dialog.setAttribute('aria-labelledby', 'mvpTitle');
    dialog.addEventListener('click', onClick);
    dialog.addEventListener('input', onInput);
    dialog.addEventListener('cancel', function (e) {
      e.preventDefault();
      if (state && state.picker) {
        state.picker = false;
        render();
        return;
      }
      close();
    });
    document.body.appendChild(dialog);
    return dialog;
  }

  function open(opts) {
    var raw = liveRaw();
    if (!raw || !raw.match || !window.VolleyMvpModel) return false;
    var m = raw.match,
      E = window.VolleyEntryMode,
      mode = E ? E.of(m) : 'FULL';
    ensureDialog();
    state = {
      after: opts && opts.after,
      ctx: context(raw),
      saved: m.mvp || null,
      options: window.VolleyMvpModel.options({
        data: mode === 'SCORE' ? null : coachData(raw),
        roster: (m.team && m.team.roster) || [],
        mode: mode,
        focus: E ? E.focusPlayer(m) : null,
      }),
      sel: fromSaved(m.mvp),
      picker: false,
      query: '',
      error: '',
      saving: false,
    };
    render();
    if (typeof dialog.showModal === 'function') {
      if (!dialog.open) dialog.showModal();
    } else dialog.setAttribute('open', '');
    focusCurrent('[aria-checked="true"]');
    if (!dialog.contains(document.activeElement)) focusCurrent('.mvp-card');
    return true;
  }
  function close() {
    if (!dialog) return;
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else dialog.removeAttribute('open');
    state = null;
  }

  window.VolleyMvp = {
    open: open,
    close: close,
    isOpen: function () {
      return !!(dialog && dialog.open);
    },
  };
})();
