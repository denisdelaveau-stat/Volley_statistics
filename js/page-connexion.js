// The sign-in and sign-up page (connexion.html), moved out of the page for the Content-Security-Policy (SYS-SEC-14).
// Spec: docs/specs/SYS-SHARE.md, UI-ADMIN, SYS-SEC.
(function () {
  var lang = 'fr';
  var MSG = {
    fr: {
      email: 'Indiquez une adresse e-mail valide.',
      pass: 'Indiquez votre mot de passe.',
      short: 'Le mot de passe doit avoir au moins 8 caractères.',
      age: 'Cochez « 15 ans ou plus » pour créer un compte.',
      priv: 'Acceptez la politique de confidentialité pour créer un compte.',
      bad: 'Adresse e-mail ou mot de passe incorrect.',
      other: 'La demande n’a pas pu aboutir. Réessayez dans un instant.',
      sent: 'Un e-mail vous a été envoyé : ouvrez le lien qu’il contient.',
      again: 'E-mail renvoyé.',
      confirmed: 'Votre adresse est confirmée. Connectez-vous.',
      expired:
        'Ce lien n’est plus valable. Connectez-vous : si votre adresse reste à confirmer, un bouton permet de renvoyer l’e-mail.',
    },
    en: {
      email: 'Enter a valid e-mail address.',
      pass: 'Enter your password.',
      short: 'The password must have at least 8 characters.',
      age: 'Tick “15 or older” to create an account.',
      priv: 'Accept the privacy policy to create an account.',
      bad: 'Wrong e-mail address or password.',
      other: 'The request failed. Try again in a moment.',
      sent: 'An e-mail has been sent to you: open the link it contains.',
      again: 'E-mail sent again.',
      confirmed: 'Your address is confirmed. Sign in.',
      expired:
        'This link is no longer valid. Sign in: if your address is still to be confirmed, a button sends the e-mail again.',
    },
  };
  var EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  function $(id) {
    return document.getElementById(id);
  }
  function set(l) {
    lang = l;
    document.body.classList.toggle('en', l === 'en');
    document.documentElement.lang = l;
    document.title = 'VollEYes · ' + (l === 'en' ? 'Sign in' : 'Connexion');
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
  function base() {
    return location.href
      .split('#')[0]
      .split('?')[0]
      .replace(/[^/]*$/, '');
  }
  // The address the link comes back with: « ?code=… » (confirmed) or an error (link expired or already used).
  var back = location.search + location.hash;
  function toConfirm(email) {
    $('cfEmail').textContent = email;
    $('cfErr').textContent = '';
    $('cfNote').hidden = true;
    $('paneIn').hidden = $('paneUp').hidden = true;
    $('paneConf').hidden = false;
  }
  $('cfAgain').addEventListener('click', function () {
    $('cfAgain').disabled = true;
    $('cfErr').textContent = '';
    window.VolleyAccount.resendConfirmation($('cfEmail').textContent).then(function (r) {
      if (r && r.ok) {
        $('cfNote').textContent = MSG[lang].again;
        $('cfNote').hidden = false;
      } else $('cfErr').textContent = MSG[lang].other;
      setTimeout(
        function () {
          $('cfAgain').disabled = false;
        },
        r && r.ok ? 30000 : 0
      );
    });
  });
  $('cfFix').addEventListener('click', function () {
    $('upGo').disabled = false;
    tab(true);
    kind('solo');
    $('upEmail').focus();
  });
  $('cfIn').addEventListener('click', function () {
    $('inEmail').value = $('cfEmail').textContent;
    tab(false);
    $('inPass').focus();
  });
  function tab(up) {
    $('paneConf').hidden = true;
    $('tabIn').setAttribute('aria-selected', String(!up));
    $('tabUp').setAttribute('aria-selected', String(up));
    $('paneIn').hidden = up;
    $('paneUp').hidden = !up;
  }
  $('tabIn').addEventListener('click', function () {
    tab(false);
  });
  $('tabUp').addEventListener('click', function () {
    tab(true);
  });
  // The sign-up: the type of account first (a list), then what this type needs. '' shows the list.
  function kind(k) {
    $('formKind').hidden = !!k;
    $('staffInfo').hidden = k !== 'staff';
    $('formSolo').hidden = k !== 'solo';
  }
  document.querySelectorAll('input[name="kind"]').forEach(function (r) {
    r.addEventListener('change', function () {
      $('kindGo').disabled = false;
    });
  });
  $('formKind').addEventListener('submit', function (e) {
    e.preventDefault();
    var r = document.querySelector('input[name="kind"]:checked');
    if (!r) return;
    if (r.value === 'club') {
      location.href = base() + 'club-request.html';
      return;
    }
    kind(r.value);
    if (r.value === 'solo') $('upEmail').focus();
  });
  document.querySelectorAll('[data-kinds]').forEach(function (b) {
    b.addEventListener('click', function () {
      kind('');
    });
  });
  if (/[?&]inscription\b/.test(location.search)) tab(true);
  // Opened from the application (js/sync-account-ui.js): « ‹ » goes back to it.
  if (/[?&]app\b/.test(location.search)) {
    var home = document.querySelector('header a.back');
    home.href = 'index.html';
    home.setAttribute('aria-label', lang === 'en' ? 'Back to the application' : 'Retour à l’application');
  }

  // After a sign-in: a person who manages a club goes to the console, the others to the application.
  function arrive() {
    var A = window.VolleyAccount,
      c = A && A.client && A.client();
    if (!c) {
      location.href = base() + 'index.html';
      return;
    }
    Promise.resolve(c.rpc('admin_clubs')).then(
      function (r) {
        var list = r && !r.error && Array.isArray(r.data) ? r.data : [];
        location.href = base() + (list.length ? 'admin.html' : 'index.html');
      },
      function () {
        location.href = base() + 'index.html';
      }
    );
  }
  $('formIn').addEventListener('submit', function (e) {
    e.preventDefault();
    var em = $('inEmail').value.trim(),
      pw = $('inPass').value,
      err = $('inErr');
    err.textContent = '';
    if (!EMAIL.test(em)) {
      err.textContent = MSG[lang].email;
      return;
    }
    if (!pw) {
      err.textContent = MSG[lang].pass;
      return;
    }
    $('inGo').disabled = true;
    window.VolleyAccount.signIn(em, pw).then(function (r) {
      if (r && r.ok && !r.needsConfirmation) {
        arrive();
        return;
      }
      $('inGo').disabled = false;
      if (r && r.error === window.VolleyAccount.UNCONFIRMED) {
        toConfirm(em);
        return;
      }
      err.textContent = MSG[lang][r && r.ok ? 'other' : 'bad'];
    });
  });
  $('inLink').addEventListener('click', function () {
    var em = $('inEmail').value.trim(),
      err = $('inErr');
    err.textContent = '';
    if (!EMAIL.test(em)) {
      err.textContent = MSG[lang].email;
      return;
    }
    window.VolleyAccount.sendLink(em, base() + 'connexion.html?lien').then(function (r) {
      if (r && r.ok) {
        $('inNote').textContent = MSG[lang].sent;
        $('inNote').hidden = false;
      } else err.textContent = MSG[lang].other;
    });
  });
  $('inForgot').addEventListener('click', function () {
    var em = $('inEmail').value.trim(),
      err = $('inErr');
    err.textContent = '';
    if (!EMAIL.test(em)) {
      err.textContent = MSG[lang].email;
      return;
    }
    window.VolleyAccount.resetPassword(em, base() + 'index.html').then(function (r) {
      if (r && r.ok) {
        $('inNote').textContent = MSG[lang].sent;
        $('inNote').hidden = false;
      } else err.textContent = MSG[lang].other;
    });
  });
  $('formSolo').addEventListener('submit', function (e) {
    e.preventDefault();
    var em = $('upEmail').value.trim(),
      pw = $('upPass').value,
      err = $('upErr');
    err.textContent = '';
    if (!EMAIL.test(em)) {
      err.textContent = MSG[lang].email;
      return;
    }
    if (pw.length < 8) {
      err.textContent = MSG[lang].short;
      return;
    }
    if (!$('upAge').checked) {
      err.textContent = MSG[lang].age;
      return;
    }
    if (!$('upPriv').checked) {
      err.textContent = MSG[lang].priv;
      return;
    }
    $('upGo').disabled = true;
    window.VolleyAccount.signUp(em, pw).then(function (r) {
      if (r && r.ok && !r.needsConfirmation) {
        arrive();
        return;
      }
      if (r && r.ok) {
        toConfirm(em);
        return;
      }
      err.textContent = MSG[lang].other;
      $('upGo').disabled = false;
    });
  });
  // Confirmed from the e-mail in another browser: back on the waiting screen, the account signs in by itself.
  if (window.VolleyAccount && window.VolleyAccount.onChange)
    window.VolleyAccount.onChange(function (s) {
      if ($('paneConf').hidden) return;
      if (s.status === 'SIGNED_IN') arrive();
      else if (window.VolleyAccount.pendingConfirmed()) {
        $('cfIn').click();
        $('inNote').textContent = MSG[lang].confirmed;
        $('inNote').hidden = false;
      }
    });
  // The link of a confirmation e-mail: the page only says that it is done, whoever is signed in on this device. The
  // links of « Recevoir un lien par e-mail » (« ?lien ») sign in and go on.
  var done = !/[?&]lien\b/.test(back) && /[?&#](code|access_token)=/.test(back) && !/[?&#]error/.test(back);
  if (done) {
    document.querySelector('.tabs').hidden = $('paneIn').hidden = $('paneUp').hidden = true;
    $('paneDone').hidden = false;
  }
  // The link of a "sign in by e-mail" opens this page signed in.
  if (window.VolleyAccount && window.VolleyAccount.ready)
    window.VolleyAccount.ready().then(function () {
      if (done) {
        history.replaceState(null, '', location.pathname);
        // The browser of the sign-up: signed in here. Any other one: the application of the sign-up is told by the server.
        var here = window.VolleyAccount.signedIn();
        $('doneGo').hidden = !here;
        $('doneBack').hidden = here;
        return;
      }
      if (
        window.VolleyAccount.state &&
        window.VolleyAccount.state().status === 'SIGNED_IN' &&
        !window.VolleyAccount.state().recovery
      ) {
        arrive();
        return;
      }
      // Opened on another device or browser: the address is confirmed, the person signs in here.
      var bad = /[?&#]error/.test(back);
      if (bad || /[?&]code=/.test(back)) {
        $('inNote').textContent = MSG[lang][bad ? 'expired' : 'confirmed'];
        $('inNote').hidden = false;
      }
    });
})();
