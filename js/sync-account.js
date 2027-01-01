/* Account of the synchronized mode (SYS-SHARE-29, -33; slice A2): sign up, sign in, sign out, current state.
 * Local mode never needs it: without a configuration or a session the application works as before. The supabase-js
 * client is created lazily and can be replaced for tests with `VolleyAccount.use(factory)`.
 * Spec: docs/specs/UI-HOME.md, SYS-SHARE. */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.VolleyAccount = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (root) {
  'use strict';
  var factory = null,
    client = null,
    session = null,
    listeners = [],
    readyPromise = null,
    recovery = false,
    langSent = null;
  // « Mot de passe oublié » (SYS-SHARE): the e-mail link of a reset opens the page signed in, in recovery: the card then
  // asks for a new password. Known by the PASSWORD_RECOVERY event, or by a link used less than an hour after this
  // device asked for it (the key below), in case the event is missed.
  var RESET = 'volleyLive.reset.v1',
    RESET_TTL = 3600 * 1000;

  function config() {
    return root.VolleySyncConfig || {};
  }
  function configured() {
    var c = config();
    return !!(c.url && c.key);
  }
  function defaultFactory(url, key) {
    // PKCE: the link of an e-mail comes back as « ?code=… » (the « # » of a share link is left alone) and only works in
    // the browser that asked for it (spectator onboarding S2).
    return root.supabase.createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' },
    });
  }
  // Waits for a promise, at most the given time; its failure does not matter.
  function within(ms, promise) {
    return new Promise(function (resolve) {
      var timer = setTimeout(resolve, ms);
      function end() {
        clearTimeout(timer);
        resolve();
      }
      Promise.resolve(promise).then(end, end);
    });
  }
  function getClient() {
    if (client) return client;
    if (!configured()) return null;
    var make = factory || (root.supabase && root.supabase.createClient ? defaultFactory : null);
    if (!make) return null;
    client = make(config().url, config().key);
    client.auth.onAuthStateChange(function (event, s) {
      session = s || null;
      if (event === 'PASSWORD_RECOVERY') recovery = true;
      if (event === 'SIGNED_OUT') recovery = false;
      notify();
      keepLang();
    });
    return client;
  }
  // Language of the e-mails (SYS-I18N-22): Supabase sends one template per kind of e-mail, and the templates of
  // supabase/email-templates choose their text with the language kept in the metadata of the account (.Data.lang).
  // It is written when the account is created (sign-up, link) and brought up to date when a signed-in person uses the
  // app in another language. Nothing else is stored.
  function uiLang() {
    var I = root.VolleyI18n || root.VolleyPageI18n;
    try {
      var l = I && I.lang ? I.lang() : null;
      return typeof l === 'string' && /^[a-z]{2}$/.test(l) ? l : null;
    } catch (e) {
      return null;
    }
  }
  function withLang(data) {
    var l = uiLang();
    if (l) data.lang = l;
    return data;
  }
  function linkOptions(redirectTo) {
    var o = { emailRedirectTo: redirectTo, shouldCreateUser: true },
      l = uiLang();
    if (l) o.data = { lang: l };
    return o;
  }
  function keepLang() {
    var l = uiLang(),
      u = session && session.user;
    if (!l || !u || recovery || !client || !client.auth || typeof client.auth.updateUser !== 'function') return;
    if ((u.user_metadata || {}).lang === l || langSent === l) return;
    langSent = l;
    Promise.resolve(client.auth.updateUser({ data: { lang: l } })).catch(function () {
      langSent = null; // tried again at the next change of the session
    });
  }
  function notify() {
    // Signed in by the link of the e-mail: nothing waits any more.
    if (signedIn()) {
      held = null;
      try {
        if (root.localStorage.getItem(PENDING)) forgetHeld();
        root.localStorage.removeItem(PENDING);
        root.localStorage.removeItem(TOKEN);
      } catch (e) {
        /* nothing kept */
      }
    }
    var s = state();
    listeners.slice().forEach(function (fn) {
      fn(s);
    });
  }
  // Anonymous sessions are not accounts (SYS-SHARE-29): they never count as signed in.
  function signedIn() {
    return !!(session && session.user && !session.user.is_anonymous);
  }
  // Without network, an expired session cannot be renewed: supabase-js answers « no session » but keeps it on the device
  // (it removes it on a sign-out, or when the server refuses it). True then: the person has not signed out.
  function sessionKept() {
    try {
      for (var i = 0; i < root.localStorage.length; i++) {
        var k = root.localStorage.key(i);
        if (!/^sb-.+-auth-token$/.test(k)) continue;
        var s = JSON.parse(root.localStorage.getItem(k));
        if (s && s.refresh_token && s.user && !s.user.is_anonymous) return true;
      }
    } catch (e) {
      /* unreadable storage: no session */
    }
    return false;
  }
  function state() {
    if (!configured()) return { status: 'UNCONFIGURED', email: null };
    if (!signedIn()) return { status: 'SIGNED_OUT', email: null };
    var s = { status: 'SIGNED_IN', email: session.user.email || '' };
    if (recovery) s.recovery = true;
    return s;
  }
  // Restores a stored session once, without ever blocking the interface.
  // The « ?code=… » of an e-mail link is used once by the client: it is removed from the address afterwards, the
  // « # » (a share link) kept.
  function resetAsked() {
    try {
      var at = +root.localStorage.getItem(RESET);
      return at > 0 && Date.now() - at < RESET_TTL;
    } catch (e) {
      return false;
    }
  }
  function forgetReset() {
    try {
      root.localStorage.removeItem(RESET);
    } catch (e) {
      /* nothing kept */
    }
  }
  function dropCode() {
    try {
      var l = root.location;
      if (!l || !/[?&]code=/.test(l.search || '')) return;
      if (signedIn() && resetAsked()) recovery = true;
      if (!root.history) return;
      var q = l.search
        .replace(/^\?/, '')
        .split('&')
        .filter(function (p) {
          return p && !/^code=/.test(p);
        })
        .join('&');
      root.history.replaceState(root.history.state, '', l.pathname + (q ? '?' + q : '') + (l.hash || ''));
    } catch (e) {
      /* the address keeps the code: harmless, it cannot be used twice */
    }
  }
  function ready() {
    if (readyPromise) return readyPromise;
    var c = getClient();
    readyPromise = c
      ? Promise.resolve(c.auth.getSession()).then(
          function (r) {
            session = (r && r.data && r.data.session) || null;
            dropCode();
            notify();
            checkPending(); // a sign-up of an earlier visit
            watch();
            return state();
          },
          function () {
            return state();
          }
        )
      : Promise.resolve(state());
    return readyPromise;
  }
  // The address must be confirmed from the e-mail before the first sign-in (product owner, 2026-12-30): the server refuses
  // it (« Confirm email » of Supabase), the screens get one code to explain it and offer to send the e-mail again.
  var UNCONFIRMED = 'EMAIL_NOT_CONFIRMED';
  function errorOf(e) {
    if (e.code === 'email_not_confirmed' || /email not confirmed/i.test(e.message || '')) return UNCONFIRMED;
    return e.message || String(e);
  }
  // The page « Connexion » (« ?valide=1 »: it says that the account is active) receives the link of the confirmation
  // e-mail, whatever the screen of the sign-up.
  function confirmPage() {
    var l = root.location;
    return l && l.href
      ? l.href
          .split('#')[0]
          .split('?')[0]
          .replace(/[^/]*$/, '') + 'connexion.html?valide=1'
      : undefined;
  }
  // The address of a sign-up not confirmed yet, kept on the device: the screens say « En attente de validation (e-mail) »
  // until the account is signed in (product owner, 2026-12-30).
  var PENDING = 'volleyLive.pendingEmail.v1';
  function pendingEmail() {
    try {
      return signedIn() ? '' : root.localStorage.getItem(PENDING) || '';
    } catch (e) {
      return '';
    }
  }
  function keepPending(email, r) {
    var waits = r.needsConfirmation || r.error === UNCONFIRMED;
    try {
      if (waits) root.localStorage.setItem(PENDING, String(email).trim());
      else if (r.ok) root.localStorage.removeItem(PENDING);
    } catch (e) {
      /* nothing kept: the message of the moment is still shown */
    }
    if (waits) {
      confirmed = false;
      notify();
      watch();
    }
    return r;
  }
  function answerFor(email, password, promise) {
    return answer(promise).then(function (r) {
      var waits = r.needsConfirmation || r.error === UNCONFIRMED;
      held = waits ? { email: email, password: password } : null;
      keepPending(email, r);
      return waits
        ? keepHeld(held).then(function () {
            return r;
          })
        : r;
    });
  }
  // The link of the e-mail often opens in another browser or on another device than the application: the address is
  // confirmed there and this page is not told. The device made a random token at the sign-up and asks the server about
  // it (signup_confirmed, migration 052) every 5 seconds while the page is shown (SYS-SHARE-54). Once confirmed, the
  // sign-in is done with what the person typed at the sign-up: nothing to type again, even when the application was
  // closed meanwhile. The password waits encrypted on this device only (AES-GCM, a key that no script can read out,
  // IndexedDB), a day at most, and is erased at the sign-in; without it the screens ask for it.
  var TOKEN = 'volleyLive.pendingToken.v1',
    WATCH_MS = 5000,
    confirmed = false,
    timer = null,
    held = null,
    trying = false;
  var VAULT = 'vh-pending-signup',
    VAULT_MS = 24 * 3600 * 1000;
  function vault(mode, act) {
    return new Promise(function (resolve, reject) {
      if (!root.indexedDB || !root.crypto || !root.crypto.subtle) return resolve(null);
      var open = root.indexedDB.open(VAULT, 1);
      open.onupgradeneeded = function () {
        open.result.createObjectStore('one');
      };
      open.onerror = reject;
      open.onsuccess = function () {
        var db = open.result,
          tx = db.transaction('one', mode),
          rq = act(tx.objectStore('one'));
        tx.oncomplete = function () {
          db.close();
          resolve(rq.result);
        };
        tx.onerror = tx.onabort = function () {
          db.close();
          reject(tx.error);
        };
      };
    }).catch(function () {
      return null; // private browsing: the memory of the page is enough while it stays open
    });
  }
  function keepHeld(h) {
    if (!root.indexedDB || !root.crypto || !root.crypto.subtle) return Promise.resolve(null);
    var iv = root.crypto.getRandomValues(new Uint8Array(12)),
      key;
    return root.crypto.subtle
      .generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
      .then(function (k) {
        key = k;
        return root.crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, new root.TextEncoder().encode(h.password));
      })
      .then(function (data) {
        if (held !== h) return null; // signed in, or another sign-up, meanwhile
        return vault('readwrite', function (s) {
          return s.put({ email: h.email, key: key, iv: iv, data: data, at: Date.now() }, 'pending');
        });
      })
      .catch(function () {
        return null;
      });
  }
  function forgetHeld() {
    held = null;
    return vault('readwrite', function (s) {
      return s.delete('pending');
    });
  }
  // What was typed at the sign-up, read again after a reload.
  function loadHeld() {
    if (held) return Promise.resolve(held);
    return vault('readonly', function (s) {
      return s.get('pending');
    }).then(function (o) {
      if (!o) return null;
      if (String(o.email).trim() !== pendingEmail() || Date.now() - o.at > VAULT_MS) return forgetHeld();
      return root.crypto.subtle.decrypt({ name: 'AES-GCM', iv: o.iv }, o.key, o.data).then(
        function (d) {
          held = { email: o.email, password: new root.TextDecoder().decode(d) };
          return held;
        },
        function () {
          return forgetHeld();
        }
      );
    });
  }
  function newToken(email) {
    var bytes = root.crypto.getRandomValues(new Uint8Array(32)),
      token = Array.prototype.map
        .call(bytes, function (b) {
          return (b < 16 ? '0' : '') + b.toString(16);
        })
        .join('');
    try {
      root.localStorage.setItem(TOKEN, JSON.stringify({ email: String(email).trim(), token: token }));
    } catch (e) {
      /* nothing kept: the return to the page still tries the sign-in */
    }
    return token;
  }
  function pendingToken() {
    var email = pendingEmail(),
      o = email && readJson(TOKEN);
    return o && o.email === email ? o.token : '';
  }
  function hidden() {
    return !!(root.document && root.document.visibilityState === 'hidden');
  }
  function checkPending() {
    var c = client,
      token = pendingToken();
    if (!c || !c.rpc || !token || confirmed) return Promise.resolve(confirmed);
    return Promise.resolve(c.rpc('signup_confirmed', { p_token: token })).then(
      function (r) {
        if (!r || r.data !== true || signedIn() || pendingToken() !== token) return false;
        confirmed = true;
        return loadHeld()
          .then(retryHeld)
          .then(function () {
            if (!signedIn()) notify();
            return true;
          });
      },
      function () {
        return false;
      }
    );
  }
  // One check at a time, only while something waits; nothing is asked while the page is hidden.
  function watch() {
    if (timer || !root.document || confirmed || !pendingToken()) return;
    timer = root.setTimeout(function () {
      (hidden() ? Promise.resolve() : checkPending()).then(function () {
        timer = null;
        watch();
      });
    }, WATCH_MS);
  }
  function retryHeld() {
    var c = client;
    if (!held || trying || !c || signedIn() || hidden()) return NO;
    var h = held;
    trying = true;
    return answer(c.auth.signInWithPassword({ email: h.email, password: h.password })).then(function (r) {
      trying = false;
      // Another refusal (wrong password of an existing account): not asked again. No network: the next return will do.
      if (held === h && (r.ok || /invalid/i.test(r.error))) forgetHeld();
      return r;
    });
  }
  if (root.document && root.document.addEventListener) {
    var back = function () {
      if (hidden()) return;
      if (pendingToken()) checkPending();
      else retryHeld();
    };
    root.document.addEventListener('visibilitychange', back);
    if (root.addEventListener) root.addEventListener('focus', back);
  }
  function answer(promise) {
    return Promise.resolve(promise).then(
      function (r) {
        if (r && r.error) return { ok: false, error: errorOf(r.error) };
        if (r && r.data && r.data.session) session = r.data.session;
        notify();
        // With "Confirm email" on, a sign-up returns a user and no session: the account exists but is not signed in.
        return { ok: true, needsConfirmation: !signedIn() };
      },
      function (e) {
        return { ok: false, error: (e && e.message) || 'NETWORK' };
      }
    );
  }
  var CACHE = 'volleyLive.account.v1';
  function readCache() {
    try {
      var o = JSON.parse(root.localStorage.getItem(CACHE) || 'null');
      return o && signedIn() && o.userId === session.user.id ? o.clubId : null;
    } catch (e) {
      return null;
    }
  }
  function writeCache(clubId) {
    try {
      root.localStorage.setItem(CACHE, JSON.stringify({ userId: session.user.id, clubId: clubId }));
    } catch (e) {
      /* storage full or unavailable: the id is read again next time */
    }
  }
  // The clubs of the account and the one the screens work in (SYS-SHARE-24). The list is kept per account so that the
  // choice survives a start without network; without a choice, or if the club is gone, the personal environment is active.
  var CLUBS = 'volleyLive.clubs.v1',
    ACTIVE = 'volleyLive.activeClub.v1';
  function readJson(key) {
    try {
      return JSON.parse(root.localStorage.getItem(key) || 'null');
    } catch (e) {
      return null;
    }
  }
  function cachedClubs() {
    var o = readJson(CLUBS);
    return o && signedIn() && o.userId === session.user.id && Array.isArray(o.clubs) ? o.clubs : [];
  }
  function activeId() {
    var o = readJson(ACTIVE),
      clubs = cachedClubs();
    if (
      o &&
      signedIn() &&
      o.userId === session.user.id &&
      clubs.some(function (c) {
        return c.id === o.clubId;
      })
    )
      return o.clubId;
    return readCache();
  }
  function need() {
    var c = getClient();
    return c || null;
  }
  var NO = Promise.resolve({ ok: false, error: 'UNCONFIGURED' });

  return {
    configured: configured,
    state: state,
    ready: ready,
    client: getClient,
    signedIn: signedIn,
    sessionKept: sessionKept,
    userId: function () {
      return signedIn() ? session.user.id : null;
    },
    onChange: function (fn) {
      listeners.push(fn);
      return function () {
        listeners = listeners.filter(function (x) {
          return x !== fn;
        });
      };
    },
    // redirectTo: the page the link of the confirmation e-mail opens (« Connexion » by default).
    signUp: function (email, password, redirectTo) {
      var c = need(),
        options = { emailRedirectTo: redirectTo || confirmPage() };
      if (c) options.data = withLang({ signup_token: newToken(email) });
      return c ? answerFor(email, password, c.auth.signUp({ email: email, password: password, options: options })) : NO;
    },
    UNCONFIRMED: UNCONFIRMED,
    pendingEmail: pendingEmail,
    // True when the address of the waiting sign-up has been confirmed and only the password is missing.
    pendingConfirmed: function () {
      return confirmed && !!pendingEmail();
    },
    checkPending: checkPending,
    retryHeld: retryHeld,
    // Sends the confirmation e-mail again. Resolves { ok } or { ok: false, error }.
    resendConfirmation: function (email, redirectTo) {
      var c = need();
      if (!c) return NO;
      return Promise.resolve(
        c.auth.resend({ type: 'signup', email: email, options: { emailRedirectTo: redirectTo || confirmPage() } })
      ).then(
        function (r) {
          return r && r.error ? { ok: false, error: errorOf(r.error) } : { ok: true };
        },
        function (e) {
          return { ok: false, error: (e && e.message) || 'NETWORK' };
        }
      );
    },
    // Sign-in by a link sent by e-mail (no password, S2). A new address creates the account. redirectTo: the page the
    // link opens, on this device. Resolves { ok } or { ok: false, error }.
    sendLink: function (email, redirectTo) {
      var c = need();
      if (!c) return NO;
      return Promise.resolve(c.auth.signInWithOtp({ email: email, options: linkOptions(redirectTo) })).then(
        function (r) {
          return r && r.error ? { ok: false, error: r.error.message || String(r.error) } : { ok: true };
        },
        function (e) {
          return { ok: false, error: (e && e.message) || 'NETWORK' };
        }
      );
    },
    // The link of the approval of a club request, sent by the platform administrator to the person's address (decision
    // of 2026-12-24). A client of its own, implicit flow and no storage: the link carries the tokens, so it works on the
    // device of the person and never touches the session of the administrator. Resolves { ok } or { ok: false, error }.
    sendInviteLink: function (email, redirectTo) {
      if (!configured() || !root.supabase || !root.supabase.createClient) return NO;
      var c = root.supabase.createClient(config().url, config().key, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, flowType: 'implicit' },
      });
      return Promise.resolve(c.auth.signInWithOtp({ email: email, options: linkOptions(redirectTo) })).then(
        function (r) {
          return r && r.error ? { ok: false, error: r.error.message || String(r.error) } : { ok: true };
        },
        function (e) {
          return { ok: false, error: (e && e.message) || 'NETWORK' };
        }
      );
    },
    // « Mot de passe oublié ? »: Supabase sends a reset link to the address; it opens redirectTo on this device, signed
    // in and in recovery. Resolves { ok } or { ok: false, error }. An unknown address is not revealed (Supabase answers
    // ok as well).
    resetPassword: function (email, redirectTo) {
      var c = need();
      if (!c) return NO;
      return Promise.resolve(c.auth.resetPasswordForEmail(email, { redirectTo: redirectTo })).then(
        function (r) {
          if (r && r.error) return { ok: false, error: r.error.message || String(r.error) };
          try {
            root.localStorage.setItem(RESET, String(Date.now()));
          } catch (e) {
            /* the PASSWORD_RECOVERY event is enough */
          }
          return { ok: true };
        },
        function (e) {
          return { ok: false, error: (e && e.message) || 'NETWORK' };
        }
      );
    },
    // New password of the signed-in account (after a reset link, or « CHANGER DE MOT DE PASSE »). Ends the recovery.
    updatePassword: function (password) {
      var c = need();
      if (!c || !signedIn()) return NO;
      return Promise.resolve(c.auth.updateUser({ password: password })).then(
        function (r) {
          if (r && r.error) return { ok: false, error: r.error.message || String(r.error) };
          recovery = false;
          forgetReset();
          notify();
          return { ok: true };
        },
        function (e) {
          return { ok: false, error: (e && e.message) || 'NETWORK' };
        }
      );
    },
    // « ANNULER » of the new password: the account stays signed in with its password unchanged.
    endRecovery: function () {
      if (!recovery) return;
      recovery = false;
      forgetReset();
      notify();
    },
    signIn: function (email, password) {
      var c = need();
      return c ? answerFor(email, password, c.auth.signInWithPassword({ email: email, password: password })) : NO;
    },
    signOut: function () {
      var c = need();
      if (!c) return NO;
      // Every device of the account is signed out on the server, then the session is always removed from this one: a slow
      // server or an error must neither block the button nor leave the session stored (SYS-SHARE-55). The removal comes
      // second and on its own, so that a late answer never removes the session of the next person who signs in.
      return within(
        3000,
        Promise.resolve(c.auth.getSession()).then(function (r) {
          var s = r && r.data && r.data.session;
          return s && c.auth.admin ? c.auth.admin.signOut(s.access_token, 'global') : null;
        })
      )
        .then(function () {
          return within(1000, c.auth.signOut({ scope: 'local' }));
        })
        .then(function () {
          session = null;
          recovery = false;
          notify();
          return { ok: true };
        });
    },
    // The personal environment created by the sign-up trigger (kind PERSONAL, SYS-SHARE-33/-34). Cached per account so
    // that a synchronized match can be created without network once it has been read one time.
    personalClubId: function () {
      var c = need();
      if (!c || !signedIn()) return Promise.resolve(null);
      var cached = readCache();
      if (cached) return Promise.resolve(cached);
      return Promise.resolve(c.from('clubs').select('id').eq('kind', 'PERSONAL').limit(1)).then(
        function (r) {
          var id = r && r.data && r.data[0] ? r.data[0].id : null;
          if (id) writeCache(id);
          return id;
        },
        function () {
          return null;
        }
      );
    },
    // The clubs the account belongs to, with its role in each: [{ id, name, kind, role }], the personal environment first.
    clubs: function () {
      var c = need();
      if (!c || !signedIn()) return Promise.resolve([]);
      return Promise.all([
        Promise.resolve(c.from('clubs').select('id, name, kind')),
        Promise.resolve(c.from('club_members').select('club_id, role').eq('user_id', session.user.id)),
      ]).then(
        function (r) {
          var roles = {};
          ((r[1] && r[1].data) || []).forEach(function (m) {
            roles[m.club_id] = m.role;
          });
          var list = ((r[0] && r[0].data) || [])
            .map(function (k) {
              return { id: k.id, name: k.name, kind: k.kind, role: roles[k.id] || '' };
            })
            .sort(function (a, b) {
              return (
                (a.kind === 'PERSONAL' ? 0 : 1) - (b.kind === 'PERSONAL' ? 0 : 1) ||
                String(a.name || '').localeCompare(String(b.name || ''))
              );
            });
          try {
            root.localStorage.setItem(CLUBS, JSON.stringify({ userId: session.user.id, clubs: list }));
          } catch (e) {
            /* the list is read again next time */
          }
          return list;
        },
        function () {
          return cachedClubs();
        }
      );
    },
    cachedClubs: cachedClubs,
    // The club in which the screens work: the chosen one, else the personal environment.
    activeClubId: function () {
      var id = activeId();
      return id ? Promise.resolve(id) : this.personalClubId();
    },
    setActiveClub: function (clubId) {
      if (!signedIn()) return false;
      try {
        root.localStorage.setItem(ACTIVE, JSON.stringify({ userId: session.user.id, clubId: clubId }));
      } catch (e) {
        return false;
      }
      notify();
      return true;
    },
    cachedClubId: activeId,
    // Account deletion (migration 010): what would be erased and what the clubs keep, read before the confirmation.
    deletionPreview: function () {
      var c = need();
      if (!c || !signedIn()) return Promise.resolve({ ok: false, error: 'SIGNED_OUT' });
      return Promise.resolve(c.rpc('account_deletion_preview', {})).then(
        function (r) {
          if (r && r.error) return { ok: false, error: r.error.message || String(r.error) };
          var d = (r && r.data) || {};
          return {
            ok: true,
            blockingClubs: Array.isArray(d.blockingClubs) ? d.blockingClubs : [],
            erasedMatches: d.erasedMatches || 0,
            keptMatches: d.keptMatches || 0,
          };
        },
        function (e) {
          return { ok: false, error: (e && e.message) || 'NETWORK' };
        }
      );
    },
    // Deletes the account on the server, then forgets the session and the account's lists on this device. The matches
    // of this device stay. LAST_ADMIN: the account is the last admin of a club that has other members.
    deleteAccount: function () {
      var c = need();
      if (!c || !signedIn()) return Promise.resolve({ ok: false, error: 'SIGNED_OUT' });
      return Promise.resolve(c.rpc('delete_my_account', {})).then(
        function (r) {
          if (r && r.error) {
            var m = r.error.message || String(r.error);
            return { ok: false, error: /LAST_ADMIN/.test(m) ? 'LAST_ADMIN' : m };
          }
          [CACHE, CLUBS, ACTIVE].forEach(function (k) {
            try {
              root.localStorage.removeItem(k);
            } catch (e) {
              /* nothing kept */
            }
          });
          return Promise.resolve(c.auth.signOut({ scope: 'local' }))
            .catch(function () {})
            .then(function () {
              session = null;
              notify();
              return { ok: true };
            });
        },
        function (e) {
          return { ok: false, error: (e && e.message) || 'NETWORK' };
        }
      );
    },
    // Tests only.
    use: function (f) {
      factory = f;
      client = null;
      session = null;
      readyPromise = null;
      listeners = [];
    },
  };
});
