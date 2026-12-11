/* Account of the synchronized mode (SYS-SHARE-29, -33; slice A2): sign up, sign in, sign out, current state.
 * Local mode never needs it: without a configuration or a session the application works as before. The supabase-js
 * client is created lazily and can be replaced for tests with `VolleyAccount.use(factory)`. */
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
    readyPromise = null;

  function config() {
    return root.VolleySyncConfig || {};
  }
  function configured() {
    var c = config();
    return !!(c.url && c.key);
  }
  function defaultFactory(url, key) {
    return root.supabase.createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } });
  }
  function getClient() {
    if (client) return client;
    if (!configured()) return null;
    var make = factory || (root.supabase && root.supabase.createClient ? defaultFactory : null);
    if (!make) return null;
    client = make(config().url, config().key);
    client.auth.onAuthStateChange(function (_event, s) {
      session = s || null;
      notify();
    });
    return client;
  }
  function notify() {
    var s = state();
    listeners.slice().forEach(function (fn) {
      fn(s);
    });
  }
  // Anonymous sessions are not accounts (SYS-SHARE-29): they never count as signed in.
  function signedIn() {
    return !!(session && session.user && !session.user.is_anonymous);
  }
  function state() {
    if (!configured()) return { status: 'UNCONFIGURED', email: null };
    return signedIn()
      ? { status: 'SIGNED_IN', email: session.user.email || '' }
      : { status: 'SIGNED_OUT', email: null };
  }
  // Restores a stored session once, without ever blocking the interface.
  function ready() {
    if (readyPromise) return readyPromise;
    var c = getClient();
    readyPromise = c
      ? Promise.resolve(c.auth.getSession()).then(
          function (r) {
            session = (r && r.data && r.data.session) || null;
            notify();
            return state();
          },
          function () {
            return state();
          }
        )
      : Promise.resolve(state());
    return readyPromise;
  }
  function answer(promise) {
    return Promise.resolve(promise).then(
      function (r) {
        if (r && r.error) return { ok: false, error: r.error.message || String(r.error) };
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
    signUp: function (email, password) {
      var c = need();
      return c ? answer(c.auth.signUp({ email: email, password: password })) : NO;
    },
    signIn: function (email, password) {
      var c = need();
      return c ? answer(c.auth.signInWithPassword({ email: email, password: password })) : NO;
    },
    signOut: function () {
      var c = need();
      if (!c) return NO;
      return Promise.resolve(c.auth.signOut()).then(function () {
        session = null;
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
    cachedClubId: readCache,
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
