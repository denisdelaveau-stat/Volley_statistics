/* Spec: docs/specs/UI-HOME.md. */
(function () {
  'use strict';
  var KEY = 'vhSplashShown';
  var forced = /[?&]splash/.test(location.search);
  if (navigator.webdriver && !forced) return; /* automated tests: the overlay would block every click */
  // Setting « Écran de démarrage » (UI-HOME, Settings): 'off' turns the animation off; on by default. The key is also
  // VolleyDomain.STORAGE.splash, written here as text because this script runs before every other one.
  try {
    if (localStorage.getItem('volleyLive.splash.v1') === 'off') return; /* even with ?splash */
  } catch (e) {
    /* storage unreadable: the animation stays on */
  }
  try {
    if (sessionStorage.getItem(KEY) && !forced) return;
    sessionStorage.setItem(KEY, '1');
  } catch (e) {}
  if (!forced && window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (/[?&]nosplash/.test(location.search)) return;
  var sp = document.createElement('div');
  sp.id = 'vhSplash';
  sp.setAttribute('aria-hidden', 'true');
  sp.innerHTML = '<canvas></canvas>' + '<div class="slogan"></div>';
  var text = 'See Beyond the Score'; // the signature of the brand, the same in both languages
  sp.querySelector('.slogan').innerHTML = text
    .split(' ')
    .map(function (w) {
      return '<span>' + w + '</span>';
    })
    .join('');
  (document.body || document.documentElement).appendChild(sp);
  var cv = sp.querySelector('canvas'),
    ctx = cv.getContext('2d');
  // The eye of the logo (the exact drawing of the product owner, enlarged 4 times by Real-ESRGAN) and the wordmark.
  var eye = new Image(),
    word = new Image();
  eye.src = 'images/splash/eye.webp';
  word.src = 'images/brand/volleyes.svg';
  var slg = sp.querySelector('.slogan'),
    words = Array.prototype.slice.call(slg.children);
  var ph = sp;
  const DUR = 7600;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const seg = (t, a, b) => clamp((t - a) / (b - a));
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const out = (x) => 1 - Math.pow(1 - x, 3);
  // ease out with a small rebound: the lids open a little too far, then settle
  const back = (x) => 1 + 2.25 * Math.pow(x - 1, 3) + 1.25 * Math.pow(x - 1, 2);
  // Only the two colours of the logo are added to it: its blue and its gold.
  const BLUE = '9,122,237',
    GOLD = '242,169,0';
  // The eye in the coordinates of its drawing (316 × 202): the two corners and the curves of the lids.
  const EW = 316,
    EH = 202,
    LX = 14,
    LY = 134,
    RX = 306,
    RY = 120,
    UP = -96,
    LOW = 262,
    MID = 127;
  let W = 390,
    H = 844,
    stars = [],
    dust = [];
  function rnd(s) {
    let x = Math.sin(s * 127.1) * 43758.5453;
    return x - Math.floor(x);
  }
  function init() {
    const r = ph.getBoundingClientRect();
    W = Math.round(r.width);
    H = Math.round(r.height);
    const d = devicePixelRatio || 1;
    cv.width = W * d;
    cv.height = H * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    stars = [];
    for (let i = 0; i < 140; i++)
      stars.push({ x: rnd(i + 1) * W, y: rnd(i + 99) * H, r: 0.35 + rnd(i + 7) * 1.1, p: rnd(i + 3) * 6.28 });
    dust = [];
    for (let i = 0; i < 56; i++)
      dust.push({
        a: rnd(i + 300) * 6.28,
        d: 0.3 + rnd(i + 400) * 0.7,
        s: 0.5 + rnd(i + 500) * 1.6,
        g: rnd(i + 600) > 0.6,
      });
  }
  function geometry() {
    // the eye fills the width of a phone, and stays within the height of a tablet
    const w = Math.min(W * 0.94, H * 0.62, 620),
      k = w / EW;
    return { k: k, x0: (W - w) / 2, y0: H * 0.4 - (EH * k) / 2, w: w, h: EH * k };
  }
  function lids(g, open) {
    const px = (p) => g.x0 + p * g.k,
      py = (p) => g.y0 + p * g.k;
    ctx.beginPath();
    ctx.moveTo(px(LX), py(LY));
    ctx.quadraticCurveTo(px(158), py(MID + (UP - MID) * open), px(RX), py(RY));
    ctx.quadraticCurveTo(px(166), py(MID + (LOW - MID) * open * 0.92), px(LX), py(LY));
    ctx.closePath();
  }
  function frame(ms) {
    const t = ms / 1000;
    // night black, then the blue of the logo rises (its colour at the edge of the drawing, so no seam shows)
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#01030a';
    ctx.fillRect(0, 0, W, H);
    const g = geometry(),
      cy = g.y0 + MID * g.k;
    ctx.globalAlpha = ease(seg(t, 0.1, 1.8));
    const bg = ctx.createRadialGradient(W / 2, H * 0.4, 10, W / 2, H * 0.45, Math.max(W, H) * 0.75);
    bg.addColorStop(0, 'rgb(1,25,65)');
    bg.addColorStop(0.3, 'rgb(1,24,63)');
    bg.addColorStop(1, 'rgb(1,10,34)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // stars
    ctx.fillStyle = '#cfe3ff';
    for (const s of stars) {
      const a = (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2.2 + s.p))) * 0.8 * seg(t, 0, 0.8) * (1 - 0.5 * seg(t, 3, 4));
      if (a <= 0.01) continue;
      ctx.globalAlpha = a;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, 6.283);
      ctx.fill();
    }
    // light dust drawn towards the eye
    ctx.globalCompositeOperation = 'lighter';
    const pull = out(seg(t, 0.2, 3.2)),
      reach = Math.max(W, H) * 0.42;
    for (let i = 0; i < dust.length; i++) {
      const p = dust[i],
        d = p.d * reach * (1 - 0.75 * pull),
        a = p.a + t * 0.25 * (i % 2 ? 1 : -1);
      ctx.globalAlpha = 0.55 * seg(t, 0.1, 0.9) * (1 - seg(t, 3, 3.8));
      if (ctx.globalAlpha <= 0.01) continue;
      ctx.fillStyle = 'rgb(' + (p.g ? GOLD : BLUE) + ')';
      ctx.beginPath();
      ctx.arc(W / 2 + Math.cos(a) * d, cy + Math.sin(a) * d * 0.6, p.s, 0, 6.283);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    // closed (a line), a blink, then the opening with a rebound; the eye grows a little while it opens
    const open = Math.max(
        0.015,
        0.015 + Math.sin(Math.PI * seg(t, 1.7, 2.15)) * 0.16 + (t > 2.2 ? back(seg(t, 2.2, 3.5)) * 0.985 : 0)
      ),
      line = seg(t, 0.8, 1.6),
      whole = ease(seg(t, 3.1, 3.9)),
      zoom = 0.94 + 0.06 * out(seg(t, 2.2, 3.8)),
      z = {
        k: g.k * zoom,
        x0: W / 2 - (g.w * zoom) / 2,
        y0: g.y0 + (g.h * (1 - zoom)) / 2,
        w: g.w * zoom,
        h: g.h * zoom,
      };
    if (eye.complete && eye.naturalWidth && t > 1.6) {
      ctx.save();
      lids(z, Math.min(open, 1.12));
      ctx.clip();
      ctx.globalAlpha = seg(t, 1.6, 2.4);
      ctx.drawImage(eye, z.x0, z.y0, z.w, z.h);
      ctx.restore();
      // then the whole drawing (nets, glow around the eye) once it is open: the logo exactly
      if (whole > 0) {
        ctx.globalAlpha = whole;
        ctx.drawImage(eye, z.x0, z.y0, z.w, z.h);
        ctx.globalAlpha = 1;
      }
    }
    // the edge of the lids: a line of light, blue on the left and gold on the right, gone once the eye is open
    if (line > 0 && whole < 1) {
      lids(z, open);
      const grow = out(line),
        grad = ctx.createLinearGradient(z.x0, 0, z.x0 + z.w, 0);
      grad.addColorStop(Math.max(0, 0.5 - grow * 0.5), 'rgba(' + BLUE + ',0)');
      grad.addColorStop(Math.max(0.01, 0.5 - grow * 0.42), 'rgb(' + BLUE + ')');
      grad.addColorStop(0.5, 'rgb(64,150,240)');
      grad.addColorStop(0.62, 'rgb(' + GOLD + ')');
      grad.addColorStop(Math.min(0.99, 0.5 + grow * 0.42), 'rgb(' + GOLD + ')');
      grad.addColorStop(Math.min(1, 0.5 + grow * 0.5), 'rgba(' + GOLD + ',0)');
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 1 - whole;
      ctx.strokeStyle = grad;
      ctx.lineCap = 'round';
      ctx.shadowColor = 'rgb(' + BLUE + ')';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 3.2 - 1.6 * seg(t, 2.2, 3.4);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
    // the name rises from a slight blur
    const wv = out(seg(t, 4, 4.8)),
      ww = Math.min(W * 0.78, g.w * 0.82),
      wh = ww * (146 / 654),
      wy = g.y0 + g.h + g.h * 0.2;
    if (wv > 0 && word.complete && word.naturalWidth) {
      ctx.save();
      ctx.globalAlpha = wv;
      if ('filter' in ctx) ctx.filter = 'blur(' + (6 * (1 - wv)).toFixed(2) + 'px)';
      ctx.drawImage(word, (W - ww) / 2, wy + 14 * (1 - wv), ww, wh);
      ctx.restore();
    }
    // the signature, word by word, under the name
    words.forEach((w, i) => {
      const k = out(seg(t, 4.8 + i * 0.2, 5.5 + i * 0.2));
      w.style.opacity = k;
      w.style.transform = `translateY(${(1 - k) * 8}px)`;
    });
    slg.style.top = wy + wh + g.h * 0.16 + 'px';
    slg.style.fontSize = Math.round(Math.max(20, Math.min(30, ww * 0.075))) + 'px';
    sp.style.opacity = 1 - ease(seg(t, 6.6, 7.6));
  }

  var start = performance.now(),
    done = false;
  function finish() {
    if (done) return;
    done = true;
    sp.style.transition = 'opacity .4s';
    sp.style.opacity = 0;
    setTimeout(function () {
      sp.remove();
    }, 450);
  }
  function loop() {
    if (done) return;
    var ms = Math.min(DUR, performance.now() - start);
    frame(ms);
    if (ms >= DUR) {
      finish();
      return;
    }
    requestAnimationFrame(loop);
  }
  sp.addEventListener('click', function () {
    if (performance.now() - start < DUR - 1000) start = performance.now() - (DUR - 1000);
  });
  window.addEventListener('resize', init);
  init();
  loop();
})();
