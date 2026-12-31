// Reveal animations and the rotating views of the public site (moved out of the page for the Content-Security-Policy, SYS-SEC-14).
var io = new IntersectionObserver(
  function (a) {
    a.forEach(function (x) {
      if (x.isIntersecting) {
        x.target.classList.add('in');
        io.unobserve(x.target);
      }
    });
  },
  { threshold: 0.12 }
);
document.querySelectorAll('.rv').forEach(function (n, i) {
  n.classList.add('d' + ((i % 3) + 1));
  io.observe(n);
});
var vt = document.querySelectorAll('[data-vc]'),
  vp = document.querySelectorAll('[data-pane]'),
  vi = 0,
  vb = document.querySelector('.vc-bar i'),
  vm;
function vs(n) {
  vi = n;
  vt.forEach(function (b, k) {
    b.classList.toggle('on', k == n);
  });
  vp.forEach(function (p, k) {
    p.classList.toggle('on', k == n);
  });
  if (vb) {
    vb.style.transition = 'none';
    vb.style.width = '0';
    void vb.offsetWidth;
    vb.style.transition = 'width 6s linear';
    vb.style.width = '100%';
  }
}
function va() {
  vm = setTimeout(function () {
    vs((vi + 1) % vt.length);
    va();
  }, 6000);
}
vt.forEach(function (b, k) {
  b.addEventListener('click', function () {
    clearTimeout(vm);
    vs(k);
    if (vb) vb.style.width = '0';
  });
});
if (vt.length) {
  var vo = new IntersectionObserver(
    function (a) {
      if (a[0].isIntersecting) {
        vs(vi);
        va();
        vo.disconnect();
      }
    },
    { threshold: 0.35 }
  );
  vo.observe(document.getElementById('coach'));
}
// Choice of language (variant E, SYS-I18N-15): the menu « FR ▾ » of the header opens and closes; a language keeps the
// section the visitor is reading (the #fragment of the address).
var lb = document.querySelector('.langsel .lang'),
  lm = document.getElementById('langMenu');
function lshow(open) {
  if (!lb || !lm) return;
  lm.hidden = !open;
  lb.setAttribute('aria-expanded', open ? 'true' : 'false');
}
if (lb && lm) {
  lb.addEventListener('click', function (e) {
    e.stopPropagation();
    lshow(lm.hidden);
    if (!lm.hidden) lm.querySelector('[aria-current]').focus();
  });
  document.addEventListener('click', function (e) {
    if (!lm.hidden && !lm.contains(e.target)) lshow(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !lm.hidden) {
      lshow(false);
      lb.focus();
    }
  });
}
document.querySelectorAll('[data-lang-link]').forEach(function (a) {
  a.addEventListener('click', function () {
    if (location.hash) a.href = a.href.split('#')[0] + location.hash;
  });
});
