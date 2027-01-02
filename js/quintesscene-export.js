/* Export of the times of the actions for QuintesScene, a separate product that cuts the highlights out of the video of a
 * match (SYS-JSON-19, UI-SPECTATOR-FOLLOW-128, UI-LIBRARY-35). The two products share this file only: no account, no
 * server, no code in common. Nothing is sent: the file is made on the device and handed to the person.
 *   build(raw, { player, successes })   the content of the file; player: number, or null for the whole team; successes:
 *                                       only the moments shown by the public card of a player, never an error
 *   cardHtml(raw, number, t, esc)       the card under the highlights of a player (Spectator View), '' with nothing timed
 *   save(data)                          share sheet on iPhone and iPad, download elsewhere
 *   openPicker(raw, title)              the sheet of the match library: the whole team or one player
 * Spec: docs/specs/SYS-JSON.md, UI-SPECTATOR-FOLLOW, UI-LIBRARY. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VolleyQuintesScene = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  var SITE = 'https://denisdelaveau-stat.github.io/quintesscene-site/',
    TYPES = {
      attack: 'attack',
      block: 'block',
      defense: 'defense',
      service: 'serve',
      reception: 'reception',
      set: 'set',
    },
    SHOWN = ['attack', 'block', 'service', 'defense']; // the moments of the public card (UI-SPECTATOR-FOLLOW-49)

  function timeOf(e) {
    var ms = e.timestamp ? Date.parse(e.timestamp) : NaN;
    return isFinite(ms) ? ms : null;
  }
  function pad(n) {
    return (n < 10 ? '0' : '') + n;
  }
  function day(ms) {
    var d = new Date(ms);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function count(v) {
    return typeof v === 'number' && isFinite(v) ? v : null;
  }
  // The actions of our players that have a time, oldest first. The opponent, the actions without a player and the
  // substitutions are left out.
  function timed(coach) {
    return (coach.events || [])
      .filter(function (e) {
        return (
          e &&
          e.player != null &&
          e.player !== 'A' &&
          e.player !== 'T' &&
          e.action !== 'substitution' &&
          timeOf(e) !== null
        );
      })
      .sort(function (a, b) {
        return timeOf(a) - timeOf(b);
      });
  }
  function coachOf(raw) {
    try {
      return root.VolleyStatsAdapter.toCoachData(raw);
    } catch (e) {
      return null; // not a match that can be read: nothing to export
    }
  }
  function roster(coach) {
    var out = {};
    ((coach.match.team && coach.match.team.roster) || []).forEach(function (p) {
      out[String(p.number)] = String(p.name || '');
    });
    return out;
  }
  function result(e) {
    var o = root.VolleyPlayer.outcome(e);
    return o === 'positive' ? 'point' : o === 'negative' ? 'error' : 'neutral';
  }
  function select(coach, options) {
    return timed(coach).filter(function (e) {
      if (options.player != null && String(e.player) !== String(options.player)) return false;
      return !options.successes || (SHOWN.indexOf(e.action) >= 0 && root.VolleyPlayer.outcome(e) === 'positive');
    });
  }
  function build(raw, options) {
    options = options || {};
    var coach = coachOf(raw);
    if (!coach) return null;
    var list = select(coach, options),
      names = roster(coach),
      m = coach.match;
    if (!list.length) return null;
    return {
      format: 'volleyes-actions',
      version: 1,
      match: {
        id: m.id == null ? null : String(m.id),
        date: day(timeOf(list[0])),
        team: (m.team && m.team.name) || '',
        opponent: (m.opponent && m.opponent.name) || '',
      },
      player:
        options.player == null ? null : { number: String(options.player), name: names[String(options.player)] || '' },
      selection: options.successes ? 'successes' : 'all',
      actions: list.map(function (e, i) {
        return {
          id: String(e.id == null ? i + 1 : e.id),
          at: new Date(timeOf(e)).toISOString(),
          set: +e.set || 1,
          type: TYPES[e.action] || 'other',
          result: result(e),
          player: { number: String(e.player), name: names[String(e.player)] || '' },
          score: { team: count(e.scoreA), opponent: count(e.scoreB) },
        };
      }),
    };
  }
  function slug(s) {
    return String(s || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase()
      .slice(0, 30);
  }
  function fileName(data) {
    var p = data.player;
    return (
      [
        'quintesscene',
        data.match.date,
        slug(data.match.team),
        slug(data.match.opponent),
        p && p.number,
        p && slug(p.name),
      ]
        .filter(Boolean)
        .join('-') + '.json'
    );
  }
  function save(data) {
    var name = fileName(data),
      text = JSON.stringify(data, null, 2);
    try {
      var file = new File([text], name, { type: 'application/json' });
      if (/iPhone|iPad|iPod/.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ files: [file] }).catch(function () {
          /* cancelled by the user */
        });
        return name;
      }
    } catch (e) {
      /* Web Share unavailable: download below */
    }
    var url = URL.createObjectURL(new Blob([text], { type: 'application/json' })),
      a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1500);
    return name;
  }
  function link(t, esc) {
    return (
      '<a class="qs-link" href="' +
      SITE +
      '" target="_blank" rel="noopener noreferrer">' +
      esc(t('quintesscene.discover')) +
      ' <span aria-hidden="true">↗</span></a>'
    );
  }
  function cardHtml(raw, number, t, esc) {
    var data = build(raw, { player: number, successes: true });
    if (!data) return '';
    return (
      '<section class="qs-card"><h3><span aria-hidden="true">🎬</span> ' +
      esc(t('quintesscene.cardTitle')) +
      '</h3><p>' +
      esc(t('quintesscene.cardText', { n: data.actions.length })) +
      '</p><button type="button" class="qs-go" data-qs-player="' +
      esc(number) +
      '"><span aria-hidden="true">⬇</span> ' +
      esc(t('quintesscene.export')) +
      '</button>' +
      link(t, esc) +
      '</section>'
    );
  }

  // ---- the sheet of the match library ----
  function openPicker(raw, title) {
    var t = root.VolleyI18n.t,
      esc = root.VolleyDom.esc,
      coach = coachOf(raw),
      list = coach ? timed(coach) : [],
      names = coach ? roster(coach) : {},
      counts = {},
      box = document.getElementById('quintessceneDialog');
    list.forEach(function (e) {
      counts[e.player] = (counts[e.player] || 0) + 1;
    });
    if (!box) {
      box = document.createElement('dialog');
      box.id = 'quintessceneDialog';
      box.className = 'match-hub-dialog';
      box.setAttribute('aria-labelledby', 'quintessceneTitle');
      document.body.appendChild(box);
    }
    function option(value, label, n, on) {
      return (
        '<label class="qs-option"><input type="radio" name="qsPlayer" value="' +
        esc(value) +
        '"' +
        (on ? ' checked' : '') +
        '><span>' +
        esc(label) +
        '</span><b>' +
        n +
        '</b></label>'
      );
    }
    box.innerHTML =
      '<div class="mh-dialog-inner"><h2 id="quintessceneTitle"><span aria-hidden="true">🎬</span> ' +
      esc(t('quintesscene.export')) +
      '</h2><p class="qs-match">' +
      esc(title) +
      '</p><p>' +
      esc(t(list.length ? 'quintesscene.sheetText' : 'quintesscene.noTime')) +
      '</p>' +
      (list.length
        ? '<fieldset class="qs-options"><legend class="visually-hidden">' +
          esc(t('quintesscene.who')) +
          '</legend>' +
          option('', t('quintesscene.team'), list.length, true) +
          Object.keys(counts)
            .sort(function (a, b) {
              return a - b;
            })
            .map(function (n) {
              return option(n, '#' + n + (names[n] ? ' ' + names[n] : ''), counts[n], false);
            })
            .join('') +
          '</fieldset><button type="button" class="qs-go" data-qs-save><span aria-hidden="true">⬇</span> <span data-qs-label></span></button>'
        : '') +
      link(t, esc) +
      '<p class="qs-msg" role="status" aria-live="polite"></p><button type="button" class="qs-close" data-qs-close>' +
      esc(t('common.close')) +
      '</button></div>';
    function chosen() {
      var on = box.querySelector('input[name="qsPlayer"]:checked');
      return on && on.value !== '' ? on.value : null;
    }
    function label() {
      var el = box.querySelector('[data-qs-label]'),
        who = chosen();
      if (el) el.textContent = t('quintesscene.exportN', { n: who === null ? list.length : counts[who] });
    }
    box.onchange = label;
    box.onclick = function (e) {
      var el = e.target.closest('button');
      if (!el) return;
      if (el.hasAttribute('data-qs-close')) return box.close();
      if (el.hasAttribute('data-qs-save'))
        box.querySelector('.qs-msg').textContent = t('quintesscene.saved', {
          name: save(build(raw, { player: chosen() })),
        });
    };
    label();
    if (!box.open) box.showModal();
  }
  return { SITE: SITE, build: build, fileName: fileName, save: save, cardHtml: cardHtml, openPicker: openPicker };
});
