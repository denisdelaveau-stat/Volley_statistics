/* VolleyLive TEST mode: window.VolleyTestMode. In the role TEST (js/shared-role.js) the reference match is played step by
   step, a rally at a time, from a bar fixed at the bottom of every screen. The position (« the rally n of N ») is shared
   by every page and every tab through localStorage; the views read the match played so far (a valid unified v2.1 document)
   instead of the capture and recompute on each step: indicators, alerts, timeouts, spectator views.
     VolleyTestMode.active()                -> true in the role TEST
     VolleyTestMode.load()                  -> Promise of the reference document (statistics/data/match_record_reference.json)
     VolleyTestMode.doc()                   -> the match played up to the position, null before the first rally or while loading
     VolleyTestMode.state()                 -> { rally, total, speed, playing }
     VolleyTestMode.step(n) / seek(n) / reset() / play() / pause()
     VolleyTestMode.truncate(raw, n), VolleyTestMode.plan(raw)   (pure, tested without a browser)
   Event on document: « volleylive:testmode » { rally, reason: 'step' | 'jump' | 'load' | 'role', timeouts: [] }.
   OPTIONAL AND REMOVABLE: nothing else depends on this file. To remove the TEST mode at productisation delete this file,
   css/test-mode.css, the blocks marked « TEST MODE (removable) » (index.html, spectator.html, sw.js, coach.js,
   js/coach-core.js, spectator.js, the dictionaries js/i18n/*.js) and docs/specs/UI-TEST-MODE.md.
   A timeout of the match reached by a step is announced and pauses the play (UI-TEST-MODE-07).
   Spec: docs/specs/UI-TEST-MODE.md. */
(function (root) {
  'use strict';

  var REF_URL = 'statistics/data/match_record_reference.json';
  var SPEEDS = [1, 2, 4];
  var BASE_DELAY = 1400; // ms per rally at ×1

  // ------------------------------------------------------------------ pure part
  function seq(e) {
    return Number(e.sequenceNumber) || 0;
  }
  // The steps of the match: one per rally. `cutoff` is the last sequence number shown after the step: everything up to
  // the first event of the next rally, so that a timeout or a substitution taken between two rallies appears with the
  // rally that precedes it.
  function plan(raw) {
    var first = {},
      last = 0;
    (raw.events || []).forEach(function (e) {
      last = Math.max(last, seq(e));
      if (e.rallyId && (first[e.rallyId] == null || seq(e) < first[e.rallyId])) first[e.rallyId] = seq(e);
    });
    var rallies = raw.rallies || [];
    return rallies.map(function (r, i) {
      var next = rallies[i + 1];
      return {
        rallyId: r.rallyId,
        set: Number(r.setNumber) || 1,
        cutoff: next && first[next.rallyId] != null ? first[next.rallyId] - 1 : last,
        score: r.scoreAfter || null,
      };
    });
  }
  function truncate(raw, n) {
    var steps = plan(raw);
    n = Math.max(0, Math.min(Math.floor(Number(n)) || 0, steps.length));
    if (!n) return null;
    var cut = steps[n - 1].cutoff,
      rallies = raw.rallies.slice(0, n),
      lastRally = rallies[n - 1],
      total = {},
      played = {};
    raw.rallies.forEach(function (r) {
      total[r.setNumber] = (total[r.setNumber] || 0) + 1;
    });
    rallies.forEach(function (r) {
      played[r.setNumber] = (played[r.setNumber] || 0) + 1;
    });
    var sets = (raw.sets || [])
      .filter(function (s) {
        return played[s.setNumber];
      })
      .map(function (s) {
        var done = played[s.setNumber] === total[s.setNumber],
          lastOfSet = rallies.filter(function (r) {
            return r.setNumber === s.setNumber;
          }),
          score = lastOfSet[lastOfSet.length - 1].scoreAfter;
        return Object.assign({}, s, {
          status: done ? 'COMPLETED' : 'IN_PROGRESS',
          finalScore: done ? s.finalScore : { our: score.our, opponent: score.opponent },
        });
      });
    var out = Object.assign({}, raw, {
      match: Object.assign({}, raw.match, {
        currentSetNumber: lastRally.setNumber,
        lifecycleStatus: n === steps.length ? 'COMPLETED' : 'IN_PROGRESS',
      }),
      sets: sets,
      rallies: rallies,
      events: raw.events.filter(function (e) {
        return seq(e) <= cut;
      }),
      live: {
        state: 'LIVE',
        lastSequenceNumber: cut,
        currentSetNumber: lastRally.setNumber,
        score: { our: lastRally.scoreAfter.our, opponent: lastRally.scoreAfter.opponent },
      },
    });
    return out;
  }
  // The timeouts revealed by the step n (between the end of the step n - 1 and the end of the step n).
  function timeoutsOf(raw, n) {
    var steps = plan(raw);
    if (n < 1 || n > steps.length) return [];
    var from = n > 1 ? steps[n - 2].cutoff : 0,
      to = steps[n - 1].cutoff;
    return (raw.events || [])
      .filter(function (e) {
        return String(e.eventType).toUpperCase() === 'TIMEOUT' && seq(e) > from && seq(e) <= to;
      })
      .map(function (e) {
        // The score at the moment of the timeout: the one of the last rally before it.
        var before = steps
          .filter(function (s, i) {
            return i < n;
          })
          .pop();
        return {
          team: e.teamId === raw.match.ourTeamId ? 'us' : 'them',
          teamId: e.teamId,
          set: Number(e.setNumber) || before.set,
          score: before.score,
        };
      });
  }

  var api = { plan: plan, truncate: truncate, timeoutsOf: timeoutsOf, SPEEDS: SPEEDS };
  if (!root.document || !root.VolleyDomain) {
    root.VolleyTestMode = api;
    return;
  }

  // ------------------------------------------------------------------ browser part
  var KEY = 'volleyLive.testMode.v1',
    t = function (key, params) {
      return root.VolleyI18n ? root.VolleyI18n.t(key, params) : key;
    },
    ref = null,
    steps = [],
    loading = null,
    cursor = { rally: 0, speed: 1, folded: true },
    timer = null,
    bar = null,
    toastTimer = null;

  function active() {
    return !!root.VolleyRole && root.VolleyRole.current() === 'test';
  }
  function read() {
    try {
      var stored = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (stored && Number(stored.rally) >= 0)
        cursor = {
          rally: Math.floor(Number(stored.rally)),
          speed: SPEEDS.indexOf(Number(stored.speed)) >= 0 ? Number(stored.speed) : 1,
          folded: stored.folded !== false,
        };
    } catch (error) {
      cursor = { rally: 0, speed: 1, folded: true };
    }
  }
  function write() {
    try {
      localStorage.setItem(KEY, JSON.stringify(cursor));
    } catch (error) {
      // Storage unavailable: the position still applies in this page.
    }
  }
  function total() {
    return steps.length;
  }
  function doc() {
    return active() && ref ? truncate(ref, cursor.rally) : null;
  }
  function state() {
    return { rally: cursor.rally, total: total(), speed: cursor.speed, playing: !!timer };
  }

  function announce(reason, timeouts) {
    if (bar) refreshBar();
    var detail = { rally: cursor.rally, reason: reason, timeouts: timeouts || [] };
    document.dispatchEvent(new CustomEvent('volleylive:testmode', { detail: detail }));
  }
  function toast(message) {
    if (!bar) return;
    var box = bar.querySelector('[data-test-toast]');
    box.textContent = message;
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      box.hidden = true;
    }, 6000);
  }
  function timeoutMessage(x) {
    var teams = ref && ref.teams ? ref.teams : [],
      team = teams.filter(function (c) {
        return c.teamId === x.teamId;
      })[0],
      name = (team && team.name) || t(x.team === 'us' ? 'testmode.us' : 'testmode.them');
    return t('testmode.timeout', {
      team: name,
      set: x.set,
      score: x.score ? x.score.our + '-' + x.score.opponent : '',
    });
  }

  // `reason` « step » plays effects and announces a timeout; « jump » (seek, reset, back) does not.
  function setRally(n, reason) {
    if (!total()) return;
    n = Math.max(0, Math.min(Math.floor(Number(n)) || 0, total()));
    var previous = cursor.rally;
    cursor.rally = n;
    write();
    var timeouts = reason === 'step' && n === previous + 1 ? timeoutsOf(ref, n) : [];
    if (timeouts.length) {
      pause();
      toast(timeouts.map(timeoutMessage).join(' · '));
    }
    announce(reason, timeouts);
    if (n >= total()) pause();
  }
  function step(delta) {
    setRally(cursor.rally + (delta || 1), delta < 0 ? 'jump' : 'step');
  }
  function seek(n) {
    setRally(n, 'jump');
  }
  function reset() {
    pause();
    setRally(0, 'jump');
    if (bar) bar.querySelector('[data-test-toast]').hidden = true;
  }
  function play() {
    if (!total() || timer) return;
    if (cursor.rally >= total()) setRally(0, 'jump');
    timer = setInterval(function () {
      setRally(cursor.rally + 1, 'step');
    }, BASE_DELAY / cursor.speed);
    if (bar) refreshBar();
  }
  function pause() {
    if (timer) clearInterval(timer);
    timer = null;
    if (bar) refreshBar();
  }
  function setSpeed(speed) {
    if (SPEEDS.indexOf(speed) < 0) return;
    cursor.speed = speed;
    write();
    if (timer) {
      pause();
      play();
    } else if (bar) refreshBar();
  }

  function load() {
    if (loading) return loading;
    loading = Promise.resolve(root.VolleyReferenceFixture || null)
      .then(function (local) {
        if (local) return local;
        return fetch(REF_URL).then(function (response) {
          if (!response.ok) throw new Error('http ' + response.status);
          return response.json();
        });
      })
      .then(function (raw) {
        ref = raw;
        steps = plan(raw);
        read();
        cursor.rally = Math.min(cursor.rally, steps.length);
        if (bar) refreshBar();
        announce('load');
        return raw;
      })
      .catch(function (error) {
        loading = null;
        if (bar) toast(t('testmode.unavailable'));
        throw error;
      });
    return loading;
  }

  // ------------------------------------------------------------------ the bar
  function label() {
    var s = state();
    if (!ref || !s.total) return t('testmode.loading');
    if (!s.rally) return t('testmode.beforeStart', { total: s.total });
    var d = truncate(ref, s.rally),
      score = d.live.score;
    return t('testmode.position', {
      set: d.live.currentSetNumber,
      rally: s.rally,
      total: s.total,
      score: score.our + '-' + score.opponent,
    });
  }
  function refreshBar() {
    if (!bar) return;
    var s = state(),
      playBtn = bar.querySelector('[data-test-play]');
    playBtn.textContent = s.playing ? '⏸' : '▶';
    playBtn.setAttribute('aria-label', t(s.playing ? 'testmode.pause' : 'testmode.play'));
    bar.querySelector('[data-test-label]').textContent = label();
    var range = bar.querySelector('[data-test-seek]');
    range.max = String(s.total || 0);
    range.value = String(s.rally);
    bar.querySelector('[data-test-speed]').value = String(s.speed);
    // Discreet by default: a small pill (play, next rally, position); the full bar opens with the arrow.
    bar.classList.toggle('test-folded', cursor.folded);
    document.documentElement.classList.toggle('has-test-bar', !cursor.folded);
    var fold = bar.querySelector('[data-test-fold]');
    fold.textContent = cursor.folded ? '▴' : '▾';
    fold.setAttribute('aria-label', t(cursor.folded ? 'testmode.unfold' : 'testmode.fold'));
    fold.setAttribute('aria-expanded', String(!cursor.folded));
    bar.querySelector('[data-test-back]').disabled = !s.rally;
    bar.querySelector('[data-test-reset]').disabled = !s.rally;
    bar.querySelector('[data-test-step]').disabled = !s.total || s.rally >= s.total;
    playBtn.disabled = !s.total;
  }
  function mount() {
    if (bar || !document.body) return;
    bar = document.createElement('div');
    bar.id = 'testBar';
    bar.className = 'test-bar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', t('testmode.region'));
    bar.innerHTML =
      '<div class="test-toast" data-test-toast role="status" aria-live="polite" hidden></div>' +
      '<div class="test-row"><span class="test-tag">TEST</span>' +
      '<button type="button" data-test-reset aria-label="' +
      t('testmode.reset') +
      '">⏮</button>' +
      '<button type="button" data-test-back aria-label="' +
      t('testmode.back') +
      '">◀</button>' +
      '<button type="button" class="test-play" data-test-play aria-label="' +
      t('testmode.play') +
      '">▶</button>' +
      '<button type="button" data-test-step aria-label="' +
      t('testmode.step') +
      '">⏭</button>' +
      '<select data-test-speed aria-label="' +
      t('testmode.speed') +
      '">' +
      SPEEDS.map(function (v) {
        return '<option value="' + v + '">×' + v + '</option>';
      }).join('') +
      '</select>' +
      '<input type="range" min="0" max="0" value="0" data-test-seek aria-label="' +
      t('testmode.seek') +
      '">' +
      '<span class="test-label" data-test-label></span>' +
      '<button type="button" data-test-fold aria-label="' +
      t('testmode.unfold') +
      '">▴</button></div>';
    document.body.appendChild(bar);
    bar.addEventListener('click', function (event) {
      var b = event.target.closest('button');
      if (!b) return;
      if (b.hasAttribute('data-test-play')) (timer ? pause : play)();
      else if (b.hasAttribute('data-test-step')) {
        pause();
        step(1);
      } else if (b.hasAttribute('data-test-fold')) {
        cursor.folded = !cursor.folded;
        write();
        refreshBar();
      } else if (b.hasAttribute('data-test-back')) {
        pause();
        step(-1);
      } else if (b.hasAttribute('data-test-reset')) reset();
    });
    bar.querySelector('[data-test-speed]').addEventListener('change', function () {
      setSpeed(Number(this.value));
    });
    bar.querySelector('[data-test-seek]').addEventListener('input', function () {
      var wanted = Number(this.value); // read before pause(), which redraws the slider
      pause();
      seek(wanted);
    });
    refreshBar();
  }
  function unmount() {
    pause();
    if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
    bar = null;
    document.documentElement.classList.remove('has-test-bar');
  }
  function refresh() {
    if (active()) {
      mount();
      load().catch(function () {});
    } else if (bar) {
      unmount();
      announce('role');
    }
  }

  // The role TEST exists only while this file is loaded.
  if (root.VolleyRole && root.VolleyRole.register) root.VolleyRole.register('test');
  root.addEventListener('storage', function (event) {
    if (event.key !== KEY || !active()) return;
    var before = cursor.rally;
    read();
    if (cursor.rally !== before) announce(cursor.rally === before + 1 ? 'step' : 'jump');
    else if (bar) refreshBar();
  });
  document.addEventListener('volleylive:role', refresh);
  root.VolleyTestMode = Object.freeze({
    active: active,
    load: load,
    doc: doc,
    state: state,
    step: step,
    seek: seek,
    reset: reset,
    play: play,
    pause: pause,
    truncate: truncate,
    plan: plan,
    timeoutsOf: timeoutsOf,
    SPEEDS: SPEEDS,
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refresh);
  else refresh();
})(typeof globalThis !== 'undefined' ? globalThis : this);
