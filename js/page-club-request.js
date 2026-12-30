// « Demander un club » (club-request.html): the form of a club that is not yet on VollEYes (moved out of the page
// Spec: docs/specs/UI-ADMIN.md, SYS-SEC.
// so that the Content-Security-Policy allows only scripts of the site, SYS-SEC-14).
(function () {
  var lang = 'fr';
  var MSG = {
    fr: {
      name: 'Indiquez le nom du club.',
      city: 'Indiquez la ville.',
      email: 'Indiquez une adresse e-mail valide.',
      privacy: 'Acceptez la politique de confidentialité pour envoyer votre demande.',
      PRIVACY_REQUIRED: 'Acceptez la politique de confidentialité pour envoyer votre demande.',
      INVALID_REQUEST: 'Vérifiez le nom, la ville et l’adresse e-mail.',
      TOO_MANY: 'Trop de demandes pour le moment : réessayez plus tard.',
      mail: 'Votre demande est enregistrée, mais l’e-mail n’est pas parti. Demandez un nouvel e-mail dans quelques minutes.',
      other: 'La demande n’a pas pu être envoyée. Réessayez dans un instant.',
    },
    en: {
      name: 'Enter the club name.',
      city: 'Enter the city.',
      email: 'Enter a valid e-mail address.',
      privacy: 'Accept the privacy policy to send your request.',
      PRIVACY_REQUIRED: 'Accept the privacy policy to send your request.',
      INVALID_REQUEST: 'Check the name, the city and the e-mail address.',
      TOO_MANY: 'Too many requests right now: try again later.',
      mail: 'Your request is saved, but the e-mail did not leave. Ask for a new e-mail in a few minutes.',
      other: 'The request could not be sent. Try again in a moment.',
    },
  };
  function set(l) {
    lang = l;
    document.body.classList.toggle('en', l === 'en');
    document.documentElement.lang = l;
    document.title = 'VollEYes · ' + (l === 'en' ? 'Club creation request' : 'Demande de création de club');
    document.querySelectorAll('[data-lang]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === l));
    });
  }
  try {
    lang = JSON.parse(localStorage.getItem('volleyLive.language.v1') || '"fr"') === 'en' ? 'en' : 'fr';
  } catch (e) {}
  if (/[?&]lang=en\b/.test(location.search)) lang = 'en';
  set(lang);
  document.querySelector('.langs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-lang]');
    if (b) set(b.getAttribute('data-lang'));
  });

  var form = document.getElementById('form'),
    err = document.getElementById('err'),
    send = document.getElementById('send');
  var mailTo = '',
    mailErr = document.getElementById('mailErr'),
    resend = document.getElementById('resend');
  // The proof of the address (UI-ADMIN-31): a link sent to it; the club is created when the person signs in with it.
  function sendLink() {
    var cfg = window.VolleySyncConfig;
    mailErr.textContent = '';
    resend.disabled = true;
    var back =
      location.href
        .split('#')[0]
        .split('?')[0]
        .replace(/[^/]*$/, '') + 'admin.html?bienvenue=1';
    var c = window.supabase.createClient(cfg.url, cfg.key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, flowType: 'implicit' },
    });
    Promise.resolve(c.auth.signInWithOtp({ email: mailTo, options: { emailRedirectTo: back, shouldCreateUser: true } }))
      .then(
        function (r) {
          if (r && r.error) mailErr.textContent = MSG[lang].mail;
        },
        function () {
          mailErr.textContent = MSG[lang].mail;
        }
      )
      .then(function () {
        setTimeout(function () {
          resend.disabled = false;
        }, 30000);
      });
  }
  resend.addEventListener('click', sendLink);
  var EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = {
      name: document.getElementById('name').value.trim(),
      city: document.getElementById('city').value.trim(),
      email: document.getElementById('email').value.trim(),
    };
    var bad = !v.name
      ? 'name'
      : !v.city
        ? 'city'
        : !EMAIL.test(v.email)
          ? 'email'
          : !document.getElementById('privacy').checked
            ? 'privacy'
            : '';
    if (bad) {
      err.textContent = MSG[lang][bad];
      return;
    }
    var cfg = window.VolleySyncConfig;
    if (!window.supabase || !cfg || !cfg.key) {
      err.textContent = MSG[lang].other;
      return;
    }
    send.disabled = true;
    err.textContent = '';
    var client = window.supabase.createClient(cfg.url, cfg.key, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    Promise.resolve(
      client.rpc('request_club', {
        p_name: v.name,
        p_city: v.city,
        p_email: v.email,
        p_accept: true,
        p_trap: document.getElementById('trap').value,
      })
    ).then(
      function (r) {
        if (r && r.error) {
          var code = String(r.error.message || '');
          err.textContent =
            MSG[lang][
              code.indexOf('TOO_MANY') === 0
                ? 'TOO_MANY'
                : code.indexOf('INVALID_REQUEST') === 0
                  ? 'INVALID_REQUEST'
                  : code.indexOf('PRIVACY_REQUIRED') === 0
                    ? 'PRIVACY_REQUIRED'
                    : 'other'
            ];
          send.disabled = false;
          return;
        }
        document.querySelectorAll('.mail').forEach(function (m) {
          m.textContent = v.email;
        });
        document.body.classList.add('sent');
        mailTo = v.email;
        sendLink();
      },
      function () {
        err.textContent = MSG[lang].other;
        send.disabled = false;
      }
    );
  });
})();
