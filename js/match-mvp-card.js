/* VolleyLive — the MVP card image (UI-COACH-MVP M4a, look A « affiche jour de match » validated on 2026-12-22, without
   photo): a PNG drawn on a canvas, Instagram feed 4:5 (1080 × 1350) or story 9:16 (1080 × 1920), for the club's future
   « Hall of Fame » wall and for sharing. Club blue gradient, the number in a large watermark, « MVP / DU MATCH », a gold
   band with the name and the position, the three figures of the MVP screen, the score, the opponent and the date.
   No real club's logo or charter. Spec: docs/specs/UI-COACH-MVP.md.

     VolleyMvpCard.model(raw, mvp)         -> the texts of the card, or null (no decision, « Pas de MVP »)
     VolleyMvpCard.draw(canvas, model, f)  -> draws the card in format f ('feed' | 'story') on the canvas
     VolleyMvpCard.blob(model, f)          -> Promise of the PNG Blob
     VolleyMvpCard.fileName(model, f)      -> « MVP_<team>_<date>_<feed|story>.png » (safe characters only)

   M4b: model.images = { logo } (js/match-mvp-media.js): the club logo top left in place of the club name. No photo of
   a player or a team since 2026-12-26 (product owner: only the logos of the clubs). */
(function () {
  'use strict';
  var t = function (key, params) {
    return window.VolleyI18n.t(key, params);
  };
  var FORMATS = {
    // Coordinates of the validated mock-up (feed 400 × 500, story 338 × 600), scaled to the image.
    feed: {
      w: 1080,
      h: 1350,
      s: 2.7,
      big: 380,
      bigTop: 34,
      mvp: 124,
      mvpTop: 52,
      stripe: 270,
      name: 34,
      stats: 32,
      statsBottom: 72,
      headTop: 20,
    },
    story: {
      w: 1080,
      h: 1920,
      s: 3.2,
      big: 330,
      bigTop: 90,
      mvp: 108,
      mvpTop: 70,
      stripe: 366,
      name: 30,
      stats: 28,
      statsBottom: 84,
      headTop: 26,
    },
  };
  var COLORS = {
    club: '#1f4fd1',
    club2: '#0b1d4d',
    night: '#05070d',
    gold: '#d8b25a',
    gold2: '#f3dc93',
    ink: '#14110a',
  };
  var FONT = '"Arial Narrow", "Roboto Condensed", "Helvetica Neue", Arial, sans-serif';
  var ROLE = { setter: 'S', oh: 'OH', mb: 'MB', opp: 'OPP', libero: 'L' };

  function upper(s) {
    return String(s == null ? '' : s).toLocaleUpperCase(window.VolleyI18n.lang ? window.VolleyI18n.lang() : 'fr');
  }
  function dateText(iso) {
    var d = new Date(String(iso || ''));
    if (isNaN(d.getTime())) return '';
    try {
      return upper(
        d.toLocaleDateString(window.VolleyI18n.lang ? window.VolleyI18n.lang() : 'fr', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })
      );
    } catch (error) {
      return d.toISOString().slice(0, 10);
    }
  }
  function coachData(raw) {
    try {
      return window.VolleyStatsAdapter.toCoachData(raw);
    } catch (error) {
      return null;
    }
  }

  // The texts of the card from the stored match and its decision.
  function model(raw, mvp) {
    var m = raw && raw.match && typeof raw.match === 'object' ? raw.match : raw;
    mvp = mvp || (m && m.mvp);
    if (!m || !mvp || (mvp.type !== 'PLAYER' && mvp.type !== 'TEAM')) return null;
    var su = window.VolleySets ? window.VolleySets.summary(m, (raw && raw.events) || []) : null,
      roster = (m.team && m.team.roster) || [],
      team = (m.team && m.team.name) || t('common.teamA'),
      out = {
        kind: mvp.type,
        team: team,
        opponent: (m.opponent && m.opponent.name) || t('common.teamB'),
        score: su ? su.wonA + ' – ' + su.wonB : '',
        date: dateText(m.matchDate || m.date || m.createdAt),
        isoDate: String(m.matchDate || m.date || m.createdAt || '').slice(0, 10),
        competition: String(m.competition || ''),
        stats: [],
      };
    if (mvp.type === 'TEAM') {
      var points = su
        ? su.sets.reduce(function (sum, s) {
            return sum + (s.a || 0);
          }, 0)
        : null;
      out.big = '★';
      out.name = upper(t('mvp.team'));
      out.role = team;
      out.stats = [
        [out.score, t('mvpCard.sets')],
        [points == null ? '' : String(points), t('mvpCard.points')],
        [String(roster.length || ''), t('mvpCard.players')],
      ].filter(function (x) {
        return x[0];
      });
      return out;
    }
    var p = roster.filter(function (r) {
        return Number(r.number) === Number(mvp.number);
      })[0],
      code = ROLE[String((p && p.position) || '').toLowerCase()],
      f = window.VolleyMvpModel ? window.VolleyMvpModel.figures(mvp, coachData(raw), roster) : null;
    out.big = String(mvp.number);
    out.name = upper('#' + mvp.number + (mvp.name ? ' ' + mvp.name : ''));
    out.role = code ? t('player.roleLong.' + code) : '';
    out.stats = f
      ? f.items.map(function (x) {
          return [x.value, t(x.label)];
        })
      : [];
    return out;
  }

  // Text with letter spacing (canvas letterSpacing is not everywhere yet): one glyph at a time.
  function spaced(ctx, text, x, y, spacing, align) {
    var chars = String(text).split(''),
      width =
        chars.reduce(function (w, c) {
          return w + ctx.measureText(c).width;
        }, 0) +
        spacing * Math.max(0, chars.length - 1);
    var cx = align === 'right' ? x - width : x;
    var saved = ctx.textAlign;
    ctx.textAlign = 'left';
    chars.forEach(function (c) {
      ctx.fillText(c, cx, y);
      cx += ctx.measureText(c).width + spacing;
    });
    ctx.textAlign = saved;
    return width;
  }
  function font(ctx, size, weight, italic) {
    ctx.font = (italic ? 'italic ' : '') + (weight || 900) + ' ' + Math.round(size) + 'px ' + FONT;
  }
  // The largest size ≤ size at which the text fits in width.
  function fit(ctx, text, size, weight, italic, width) {
    var s = size;
    font(ctx, s, weight, italic);
    while (s > 8 && ctx.measureText(text).width > width) {
      s -= 1;
      font(ctx, s, weight, italic);
    }
    return s;
  }

  // The logo in a box of the head line, its proportions kept; returns the width used.
  function drawLogo(ctx, img, x, y, box) {
    var iw = img.naturalWidth || img.width,
      ih = img.naturalHeight || img.height;
    if (!iw || !ih) return 0;
    var k = Math.min(box / iw, box / ih);
    ctx.drawImage(img, x, y, iw * k, ih * k);
    return iw * k;
  }

  function draw(canvas, card, format) {
    var F = FORMATS[format] || FORMATS.feed,
      s = F.s,
      W = F.w,
      H = F.h,
      ctx = canvas.getContext('2d');
    canvas.width = W;
    canvas.height = H;
    ctx.textBaseline = 'top';
    // Background: the club gradient (160°).
    var g = ctx.createLinearGradient(W * 0.33, 0, W * 0.67, H);
    g.addColorStop(0, COLORS.club);
    g.addColorStop(0.62, COLORS.club2);
    g.addColorStop(1, COLORS.night);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    var logo = (card.images || {}).logo;
    var mvpSize = F.mvp,
      mvpTop = F.mvpTop + (logo ? 8 : 0);
    // The number (or ★) in a large watermark on the right (no photo since 2026-12-26).
    font(ctx, F.big * s, 900, true);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.textAlign = 'right';
    ctx.fillText(card.big, W + 26 * s, F.bigTop * s);
    // Head line: the logo of the club, else the team (left), and the competition (right).
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    font(ctx, 11 * s, 800);
    if (logo) drawLogo(ctx, logo, 22 * s, (F.headTop - 8) * s, 34 * s);
    else spaced(ctx, upper(card.team), 24 * s, F.headTop * s, 2 * s, 'left');
    if (card.competition && format === 'feed') {
      fit(ctx, upper(card.competition), 11 * s, 800, false, 150 * s);
      spaced(ctx, upper(card.competition), W - 24 * s, F.headTop * s, 2 * s, 'right');
    }
    // « MVP » and « DU MATCH ».
    font(ctx, mvpSize * s, 900, true);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillText('MVP', 20 * s, mvpTop * s + 6 * s);
    ctx.fillStyle = '#fff';
    ctx.fillText('MVP', 20 * s, mvpTop * s);
    font(ctx, 20 * s, 900);
    ctx.fillStyle = COLORS.gold2;
    spaced(ctx, upper(t('mvpCard.ofTheMatch')), 22 * s, mvpTop * s + mvpSize * 0.85 * s + 6 * s, 6 * s, 'left');
    // The gold band, tilted, with the name and the position.
    ctx.save();
    ctx.translate(0, F.stripe * s);
    ctx.rotate((-8 * Math.PI) / 180);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(-45 * s, -5 * s, 530 * s, 76 * s);
    ctx.fillStyle = COLORS.gold;
    ctx.fillRect(-40 * s, 0, 520 * s, 66 * s);
    ctx.fillStyle = COLORS.ink;
    var nameSize = fit(ctx, card.name, F.name * s, 900, true, (format === 'feed' ? 330 : 280) * s);
    ctx.fillText(card.name, 28 * s, 2 * s + (F.name * s - nameSize) / 2);
    if (card.role) {
      font(ctx, 12 * s, 800);
      spaced(ctx, upper(card.role), 28 * s, 2 * s + F.name * 0.95 * s + 2 * s, 2 * s, 'left');
    }
    ctx.restore();
    // The figures: three columns, a gold rule on the left of each.
    var cols = card.stats.slice(0, 3),
      left = 24 * s,
      width = W - 48 * s,
      colW = (width - 16 * s) / 3,
      top = H - F.statsBottom * s - (F.stats + 22) * s;
    cols.forEach(function (c, i) {
      var x = left + i * (colW + 8 * s);
      ctx.fillStyle = COLORS.gold;
      ctx.fillRect(x, top, 3 * s, (F.stats + 20) * s);
      ctx.fillStyle = '#fff';
      fit(ctx, c[0], F.stats * s, 900, false, colW - 14 * s);
      ctx.fillText(c[0], x + 11 * s, top);
      ctx.fillStyle = 'rgba(255,255,255,0.78)';
      fit(ctx, upper(c[1]), 10.5 * s, 700, false, colW - 18 * s - upper(c[1]).length * s);
      spaced(ctx, upper(c[1]), x + 11 * s, top + (F.stats + 6) * s, 1 * s, 'left');
    });
    // Foot: the score and the opponent, the date.
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, H - 54 * s, W, 54 * s);
    ctx.fillStyle = '#fff';
    var y = H - 54 * s + 15 * s;
    font(ctx, 23 * s, 800);
    ctx.fillText(card.score, 24 * s, y);
    var scoreW = ctx.measureText(card.score).width;
    font(ctx, 14 * s, 800);
    var dateW = ctx.measureText(card.date).width;
    // The opponent shrinks to the room left between the score and the date.
    fit(ctx, upper(t('mvpCard.vs', { team: card.opponent })), 14 * s, 800, false, W - 60 * s - scoreW - dateW);
    ctx.fillText(upper(t('mvpCard.vs', { team: card.opponent })), 24 * s + scoreW + 8 * s, y + 7 * s);
    font(ctx, 14 * s, 800);
    ctx.textAlign = 'right';
    ctx.fillText(card.date, W - 24 * s, y + 4 * s);
    ctx.textAlign = 'left';
    return canvas;
  }

  function blob(card, format) {
    var canvas = document.createElement('canvas');
    draw(canvas, card, format);
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (b) {
        if (b) resolve(b);
        else reject(new Error('png'));
      }, 'image/png');
    });
  }
  function fileName(card, format) {
    var safe = function (v) {
      return String(v || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^A-Za-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
    };
    return (
      ['MVP', safe(card.team), safe(card.isoDate), format === 'story' ? 'story' : 'feed'].filter(Boolean).join('_') +
      '.png'
    );
  }

  window.VolleyMvpCard = { FORMATS: Object.keys(FORMATS), model: model, draw: draw, blob: blob, fileName: fileName };
})();
