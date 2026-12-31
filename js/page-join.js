// « Rejoindre un club » (rejoindre.html), moved out of the page for the Content-Security-Policy (SYS-SEC-14).
// Spec: docs/specs/UI-ADMIN.md, SYS-SEC.
// « Rejoindre un club » (UI-ADMIN-47): the page of an invitation link made in the console (UI-ADMIN-46). It reads the
// club and the role of the link, lets the person sign in or create an account, then accepts the invitation and opens
// the application. The token is kept on this device until it is used, so that a sign-in link by e-mail comes back here.
// Staff invitation (UI-ADMIN-58, migration 042): the link is rejoindre.html?invite=<token>; the e-mail of the console
// brings it back signed in (tokens in the hash, implicit flow) and the page then joins by itself. An invitation with an
// address is accepted only by the account of that address (WRONG_ACCOUNT).
(function () {
  var lang = 'fr',
    KEY = 'volleyLive.invite.v1',
    up = false,
    info = null;
  var ROLE = {
    fr: { ADMIN: 'comme administrateur', COACH: 'comme coach', SCORER: 'comme marqueur' },
    en: { ADMIN: 'as an administrator', COACH: 'as a coach', SCORER: 'as a scorer' },
  };
  var MSG = {
    fr: {
      none: 'Ce lien d’invitation est incomplet : demandez un nouveau lien à l’administrateur du club.',
      NOT_FOUND: 'Ce lien d’invitation n’existe pas : demandez un nouveau lien à l’administrateur du club.',
      USED: 'Ce lien a déjà servi : demandez un nouveau lien à l’administrateur du club.',
      REVOKED: 'Cette invitation a été annulée par le club.',
      EXPIRED: 'Ce lien a expiré (7 jours) : demandez un nouveau lien à l’administrateur du club.',
      email: 'Indiquez une adresse e-mail valide.',
      pass: 'Indiquez votre mot de passe.',
      short: 'Le mot de passe doit avoir au moins 8 caractères.',
      age: 'Cochez « 15 ans ou plus » pour créer un compte.',
      priv: 'Acceptez la politique de confidentialité pour créer un compte.',
      unconf: 'Adresse à confirmer : ouvrez le lien de l’e-mail reçu à l’inscription, puis connectez-vous.',
      bad: 'Adresse e-mail ou mot de passe incorrect.',
      other: 'La demande n’a pas pu aboutir. Réessayez dans un instant.',
      sent: 'Un e-mail vous a été envoyé : ouvrez son lien sur cet appareil pour rejoindre le club.',
      confirm:
        'Compte créé. Ouvrez le lien de l’e-mail de confirmation sur cet appareil, puis revenez sur ce lien d’invitation.',
      joined: 'Vous avez rejoint le club.',
      DECLINED: 'Cette invitation a été refusée : demandez à l’administrateur du club de vous la renvoyer.',
      refused: 'Invitation refusée. L’administrateur du club le verra dans son Staff.',
      WRONG_ACCOUNT:
        'Cette invitation est réservée à une autre adresse e-mail : connectez-vous avec l’adresse qui l’a reçue.',
      hello: 'Bonjour ',
    },
    en: {
      none: 'This invitation link is incomplete: ask the club administrator for a new link.',
      NOT_FOUND: 'This invitation link does not exist: ask the club administrator for a new link.',
      USED: 'This link has already been used: ask the club administrator for a new link.',
      REVOKED: 'This invitation was cancelled by the club.',
      EXPIRED: 'This link has expired (7 days): ask the club administrator for a new link.',
      email: 'Enter a valid e-mail address.',
      pass: 'Enter your password.',
      short: 'The password must have at least 8 characters.',
      age: 'Tick “15 or older” to create an account.',
      priv: 'Accept the privacy policy to create an account.',
      unconf: 'Address to confirm: open the link of the e-mail you received when you signed up, then sign in.',
      bad: 'Wrong e-mail address or password.',
      other: 'The request failed. Try again in a moment.',
      sent: 'An e-mail has been sent to you: open its link on this device to join the club.',
      confirm:
        'Account created. Open the link of the confirmation e-mail on this device, then come back to this invitation link.',
      joined: 'You joined the club.',
      DECLINED: 'This invitation was declined: ask the club administrator to send it again.',
      refused: 'Invitation declined. The club administrator will see it in the Staff list.',
      WRONG_ACCOUNT: 'This invitation is for another e-mail address: sign in with the address that received it.',
      hello: 'Hello ',
    },
  };
  // The welcome after the invitation is accepted (UI-ADMIN-65): the club, the role, the teams, what the role allows.
  var W = {
    fr: {
      title: 'Bienvenue ',
      ask: 'Bonjour ',
      accept: 'Accepter l’invitation',
      refuse: 'Refuser',
      by: 'Vous avez été invité par ',
      roleT: 'Votre rôle',
      teamsAll: 'Vous voyez toutes les équipes du club.',
      noTeam:
        'Aucune équipe ne vous est confiée pour l’instant : demandez à l’administrateur du club de vous en confier.',
      canT: 'Vous pouvez',
      noT: 'Pas vous',
      goApp: 'Ouvrir l’application',
      goAdmin: 'Ouvrir la console du club',
      help: 'Un doute ? Contactez l’administrateur du club.',
      role: { ADMIN: 'Administrateur', COACH: 'Coach', SCORER: 'Marqueur' },
      can: {
        ADMIN: [
          'Gérer les équipes, les joueurs et les compositions',
          'Inviter le staff et choisir ses équipes',
          'Publier le club et ses matchs',
        ],
        COACH: [
          'Voir vos équipes et leurs joueurs',
          'Changer un joueur d’équipe, régler son numéro et son poste',
          'Saisir et suivre les matchs de vos équipes',
        ],
        SCORER: ['Saisir les matchs de vos équipes', 'Consulter les équipes et les joueurs'],
      },
      no: {
        ADMIN: ['Retirer ou rétrograder l’administrateur principal'],
        COACH: ['Créer, renommer ou supprimer une équipe', 'Inviter du monde dans le staff'],
        SCORER: ['Modifier les équipes ou les joueurs', 'Inviter du monde dans le staff'],
      },
    },
    en: {
      title: 'Welcome ',
      ask: 'Hello ',
      accept: 'Accept the invitation',
      refuse: 'Decline',
      by: 'You were invited by ',
      roleT: 'Your role',
      teamsAll: 'You see every team of the club.',
      noTeam: 'No team is given to you yet: ask the club administrator to give you some.',
      canT: 'You can',
      noT: 'Not you',
      goApp: 'Open the app',
      goAdmin: 'Open the club console',
      help: 'Not sure? Contact the club administrator.',
      role: { ADMIN: 'Administrator', COACH: 'Coach', SCORER: 'Scorer' },
      can: {
        ADMIN: [
          'Manage the teams, the players and the line-ups',
          'Invite the staff and choose their teams',
          'Publish the club and its matches',
        ],
        COACH: [
          'See your teams and their players',
          'Move a player to another team, set the number and the position',
          'Record and follow the matches of your teams',
        ],
        SCORER: ['Record the matches of your teams', 'Read the teams and the players'],
      },
      no: {
        ADMIN: ['Remove or demote the main administrator'],
        COACH: ['Create, rename or delete a team', 'Invite people to the staff'],
        SCORER: ['Change the teams or the players', 'Invite people to the staff'],
      },
    },
  };
  var welcome = null,
    choice = false;
  function fill(id, items) {
    var ul = $(id);
    ul.textContent = '';
    items.forEach(function (t) {
      var li = document.createElement('li');
      li.textContent = t;
      ul.appendChild(li);
    });
  }
  function renderWelcome() {
    if (!welcome) return;
    var w = welcome,
      t = W[lang],
      role = w.role;
    $('wBadge').textContent = String(w.club || '')
      .split(/\s+/)
      .slice(0, 2)
      .map(function (x) {
        return x.charAt(0);
      })
      .join('')
      .toUpperCase();
    $('wClub').textContent = w.club || '';
    $('wCity').textContent = w.city || '';
    $('wTitle').textContent = (choice ? t.ask : t.title) + (w.first_name || '') + (w.first_name ? ' !' : '!');
    $('wBy').textContent = w.invited_by ? t.by + w.invited_by + '.' : '';
    $('wBy').hidden = !w.invited_by;
    $('wRoleT').textContent = t.roleT;
    $('wPill').textContent = t.role[role] || role;
    $('wPill').className = 'pill ' + String(role).toLowerCase();
    var chips = $('wTeams');
    chips.textContent = '';
    var names = w.teams;
    if (names)
      names.forEach(function (n) {
        var s = document.createElement('span');
        s.className = 'chip';
        s.textContent = n;
        chips.appendChild(s);
      });
    $('wNoTeam').textContent = names ? (names.length === 0 ? t.noTeam : '') : t.teamsAll;
    $('wNoTeam').hidden = names ? names.length !== 0 : false;
    $('wCanT').textContent = t.canT;
    $('wNoT').textContent = t.noT;
    fill('wCan', t.can[role] || []);
    fill('wNo', t.no[role] || []);
    $('wGo').textContent = choice ? t.accept : role === 'ADMIN' ? t.goAdmin : t.goApp;
    $('wRefuse').textContent = t.refuse;
    $('wRefuse').hidden = !choice;
    $('wHelp').textContent = t.help;
  }
  function showWelcome(w, asChoice) {
    welcome = w;
    choice = !!asChoice;
    $('wGo').disabled = false;
    document.body.classList.add('welcomed');
    ['club', 'state', 'paneMe', 'paneOut'].forEach(function (id) {
      $(id).hidden = true;
    });
    $('welcome').hidden = false;
    renderWelcome();
    $('wGo').onclick = asChoice
      ? accept
      : function () {
          location.href = base() + (w.role === 'ADMIN' ? 'admin.html' : 'index.html');
        };
    $('wRefuse').onclick = refuse;
  }
  var EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  function $(id) {
    return document.getElementById(id);
  }
  var A = window.VolleyAccount;
  function set(l) {
    lang = l;
    document.body.classList.toggle('en', l === 'en');
    document.documentElement.lang = l;
    document.title = 'VollEYes · ' + (l === 'en' ? 'Join a club' : 'Rejoindre un club');
    document.querySelectorAll('[data-lang]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-lang') === l));
    });
    if (info) $('clubRole').textContent = ROLE[lang][info.role] || '';
    renderWelcome();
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
  var fromMail = location.hash.indexOf('access_token=') >= 0;
  var q = /[?&]invite=([0-9a-f]+)/i.exec(location.search);
  var token = q ? q[1] : fromMail ? '' : location.hash.replace(/^#/, '');
  try {
    if (token) localStorage.setItem(KEY, token);
    else token = localStorage.getItem(KEY) || '';
  } catch (e) {}
  function base() {
    return location.href
      .split('#')[0]
      .split('?')[0]
      .replace(/[^/]*$/, '');
  }
  function stop(code) {
    $('welcome').hidden = true;
    $('state').hidden = false;
    $('state').textContent = MSG[lang][code] || MSG[lang].other;
    $('paneMe').hidden = true;
    $('paneOut').hidden = true;
  }
  function client() {
    return A && A.client && A.client();
  }
  // The tokens of the e-mail link are read first, then removed from the address.
  function session() {
    if (!fromMail) return Promise.resolve();
    var p = new URLSearchParams(location.hash.replace(/^#/, ''));
    history.replaceState(null, '', location.pathname + location.search);
    var c = client();
    if (!c || !c.auth || !c.auth.setSession) return Promise.resolve();
    return Promise.resolve(
      c.auth.setSession({ access_token: p.get('access_token'), refresh_token: p.get('refresh_token') })
    ).then(
      function () {
        return signedSoon(30);
      },
      function () {}
    );
  }
  // The account state follows the new session a moment later: wait for it, 3 s at most.
  function signedSoon(n) {
    if (signedIn() || n <= 0) return Promise.resolve();
    return new Promise(function (res) {
      setTimeout(res, 100);
    }).then(function () {
      return signedSoon(n - 1);
    });
  }
  function signedIn() {
    return A && A.state && A.state().status === 'SIGNED_IN';
  }
  function show() {
    if (signedIn()) {
      $('meEmail').textContent = A.state().email || '';
      $('paneMe').hidden = false;
      $('paneOut').hidden = true;
    } else {
      $('paneMe').hidden = true;
      $('paneOut').hidden = false;
    }
  }
  // Signed in: the person first sees what the invitation offers, then accepts or declines (migration 047).
  function join() {
    var c = client();
    if (!c) return stop('other');
    $('join').disabled = true;
    Promise.resolve(c.rpc('invitation_preview', { p_token: token })).then(
      function (r) {
        $('join').disabled = false;
        if (r && r.error) return fail(r.error);
        if (r && r.data && typeof r.data === 'object' && r.data.role) showWelcome(r.data, true);
        else stop('other');
      },
      function () {
        $('join').disabled = false;
        stop('other');
      }
    );
  }
  function fail(e) {
    var code = String((e && e.message) || '');
    if (code.indexOf('WRONG_ACCOUNT') === 0) return stop('WRONG_ACCOUNT');
    stop(code.indexOf('NOT_FOUND') === 0 ? 'USED' : 'other');
  }
  function refuse() {
    var c = client();
    if (!c) return stop('other');
    $('wRefuse').disabled = true;
    Promise.resolve(c.rpc('decline_invitation', { p_token: token })).then(
      function (r) {
        $('wRefuse').disabled = false;
        if (r && r.error) return fail(r.error);
        try {
          localStorage.removeItem(KEY);
        } catch (e) {}
        stop('refused');
        $('state').style.color = '#cfe6ff';
      },
      function () {
        $('wRefuse').disabled = false;
        stop('other');
      }
    );
  }
  function accept() {
    var c = client();
    if (!c) return stop('other');
    $('wGo').disabled = true;
    Promise.resolve(c.rpc('accept_invitation', { p_token: token })).then(
      function (r) {
        if (r && r.error) {
          $('wGo').disabled = false;
          return fail(r.error);
        }
        try {
          localStorage.removeItem(KEY);
        } catch (e) {}
        try {
          if (A.setActiveClub && r && r.data) A.setActiveClub(r.data);
        } catch (e) {}
        $('state').textContent = '';
        $('note').textContent = MSG[lang].joined;
        function leave() {
          location.href = base() + (info && info.role === 'ADMIN' ? 'admin.html' : 'index.html');
        }
        // The welcome page tells the person where she arrived; without an answer of the server, straight to the app.
        Promise.resolve(c.rpc('invitation_welcome', { p_club: r.data })).then(function (w) {
          if (w && w.data && typeof w.data === 'object' && w.data.role) showWelcome(w.data);
          else leave();
        }, leave);
      },
      function () {
        $('join').disabled = false;
        stop('other');
      }
    );
  }
  $('join').addEventListener('click', join);
  $('other').addEventListener('click', function () {
    A.signOut().then(show);
  });
  function tab(u) {
    up = u;
    $('tabIn').setAttribute('aria-selected', String(!u));
    $('tabUp').setAttribute('aria-selected', String(u));
    $('upOnly').hidden = !u;
    $('goIn').hidden = u;
    $('goUp').hidden = !u;
    $('linkRow').hidden = u;
    $('pass').setAttribute('autocomplete', u ? 'new-password' : 'current-password');
    $('err').textContent = '';
  }
  $('tabIn').addEventListener('click', function () {
    tab(false);
  });
  $('tabUp').addEventListener('click', function () {
    tab(true);
  });
  $('form').addEventListener('submit', function (e) {
    e.preventDefault();
    var em = $('email').value.trim(),
      pw = $('pass').value,
      err = $('err');
    err.textContent = '';
    if (!EMAIL.test(em)) {
      err.textContent = MSG[lang].email;
      return;
    }
    if (!up && !pw) {
      err.textContent = MSG[lang].pass;
      return;
    }
    if (up && pw.length < 8) {
      err.textContent = MSG[lang].short;
      return;
    }
    if (up && !$('age').checked) {
      err.textContent = MSG[lang].age;
      return;
    }
    if (up && !$('priv').checked) {
      err.textContent = MSG[lang].priv;
      return;
    }
    $('go').disabled = true;
    (up ? A.signUp(em, pw, base() + 'rejoindre.html') : A.signIn(em, pw)).then(function (r) {
      if (r && r.ok && !r.needsConfirmation) return join();
      $('go').disabled = false;
      if (r && r.ok) {
        $('note').textContent = MSG[lang].confirm;
        $('note').hidden = false;
        return;
      }
      err.textContent = MSG[lang][up ? 'other' : r && r.error === A.UNCONFIRMED ? 'unconf' : 'bad'];
    });
  });
  $('byLink').addEventListener('click', function () {
    var em = $('email').value.trim(),
      err = $('err');
    err.textContent = '';
    if (!EMAIL.test(em)) {
      err.textContent = MSG[lang].email;
      return;
    }
    A.sendLink(em, base() + 'rejoindre.html').then(function (r) {
      if (r && r.ok) {
        $('note').textContent = MSG[lang].sent;
        $('note').hidden = false;
      } else err.textContent = MSG[lang].other;
    });
  });
  if (!token) return stop('none');
  var c = client();
  if (!c) return stop('other');
  Promise.resolve(c.rpc('invitation_info', { p_token: token })).then(
    function (r) {
      if (r && r.error) return stop(String(r.error.message || '').indexOf('NOT_FOUND') === 0 ? 'NOT_FOUND' : 'other');
      info = (r && r.data) || {};
      if (info.state && info.state !== 'VALID') return stop(info.state);
      $('clubName').textContent =
        (info.first_name ? MSG[lang].hello + info.first_name + ' · ' : '') + (info.club || '');
      $('clubRole').textContent = ROLE[lang][info.role] || '';
      $('club').hidden = false;
      if (info.email && !$('email').value) $('email').value = info.email;
      return session()
        .then(function () {
          return A.ready ? A.ready() : null;
        })
        .then(function () {
          show();
          // Back from the e-mail of the console, signed in: the invitation is accepted at once.
          if (fromMail && signedIn()) join();
        });
    },
    function () {
      stop('other');
    }
  );
})();
