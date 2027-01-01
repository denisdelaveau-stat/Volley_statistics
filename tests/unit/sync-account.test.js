'use strict';
// Account (slice A2): states, sign-up/in/out, anonymous sessions never count, local mode without configuration.
const test = require('node:test');
const assert = require('node:assert/strict');

function load(config) {
  delete require.cache[require.resolve('../../js/sync-account.js')];
  globalThis.VolleySyncConfig = config;
  return require('../../js/sync-account.js');
}
function fakeClient(over) {
  let handler = null;
  const c = {
    auth: {
      getSession: async () => ({ data: { session: over && over.session ? over.session : null } }),
      onAuthStateChange: (fn) => {
        handler = fn;
      },
      signUp: async () => (over && over.signUp) || { data: { user: { id: 'u1' }, session: null } },
      signInWithPassword: async () =>
        (over && over.signIn) || { data: { session: { user: { id: 'u1', email: 'a@x.fr' } } } },
      signOut: async () => ({}),
    },
    from: () => ({ select: () => ({ eq: () => ({ limit: async () => ({ data: [{ id: 'club-1' }] }) }) }) }),
    fire: (s) => handler && handler('X', s),
  };
  return c;
}

test('without URL or key the application stays local: UNCONFIGURED, every action refused', async () => {
  const A = load({ url: 'https://x.supabase.co', key: '' });
  assert.equal(A.configured(), false);
  assert.deepEqual(A.state(), { status: 'UNCONFIGURED', email: null });
  assert.deepEqual(await A.signIn('a@x.fr', 'password1'), { ok: false, error: 'UNCONFIGURED' });
});

test('configured and no session: SIGNED_OUT; a stored session is restored by ready()', async () => {
  const A = load({ url: 'u', key: 'k' });
  A.use(() => fakeClient());
  assert.equal(A.state().status, 'SIGNED_OUT');
  const B = load({ url: 'u', key: 'k' });
  B.use(() => fakeClient({ session: { user: { id: 'u1', email: 'a@x.fr' } } }));
  assert.deepEqual(await B.ready(), { status: 'SIGNED_IN', email: 'a@x.fr' });
});

test('sign in: state SIGNED_IN, listeners told, user id known', async () => {
  const A = load({ url: 'u', key: 'k' });
  A.use(() => fakeClient());
  const seen = [];
  A.onChange((s) => seen.push(s.status));
  const r = await A.signIn('a@x.fr', 'password1');
  assert.equal(r.ok, true);
  assert.equal(A.state().status, 'SIGNED_IN');
  assert.equal(A.userId(), 'u1');
  assert.ok(seen.includes('SIGNED_IN'));
});

test('sign-up with e-mail confirmation on: account created, not signed in, the caller is told', async () => {
  const A = load({ url: 'u', key: 'k' });
  A.use(() => fakeClient());
  const r = await A.signUp('a@x.fr', 'password1');
  assert.deepEqual(r, { ok: true, needsConfirmation: true });
  assert.equal(A.state().status, 'SIGNED_OUT');
});

test('a server error is returned as text, nothing throws', async () => {
  const A = load({ url: 'u', key: 'k' });
  A.use(() => fakeClient({ signIn: { error: { message: 'Invalid login credentials' } } }));
  assert.deepEqual(await A.signIn('a@x.fr', 'bad'), { ok: false, error: 'Invalid login credentials' });
  assert.equal(A.state().status, 'SIGNED_OUT');
});

test('an anonymous session is not an account (SYS-SHARE-29)', async () => {
  const A = load({ url: 'u', key: 'k' });
  const c = fakeClient();
  A.use(() => c);
  A.client();
  c.fire({ user: { id: 'anon', is_anonymous: true } });
  assert.equal(A.state().status, 'SIGNED_OUT');
  assert.equal(A.userId(), null);
});

test('sign out returns to SIGNED_OUT; the personal club is read through the database rules', async () => {
  const A = load({ url: 'u', key: 'k' });
  A.use(() => fakeClient());
  await A.signIn('a@x.fr', 'password1');
  assert.equal(await A.personalClubId(), 'club-1');
  await A.signOut();
  assert.equal(A.state().status, 'SIGNED_OUT');
  assert.equal(await A.personalClubId(), null);
});

test('sign out: every device on the server, then always this one, even if the server fails or never answers', async (t) => {
  for (const server of ['ok', 'error', 'silent']) {
    const calls = [];
    const A = load({ url: 'u', key: 'k' });
    A.use(() => {
      const c = fakeClient({ session: { access_token: 'tok', user: { id: 'u1', email: 'a@x.fr' } } });
      c.auth.admin = {
        signOut: (token, scope) => {
          calls.push(token + ':' + scope);
          if (server === 'error') return Promise.reject(new Error('502'));
          return server === 'silent' ? new Promise(() => {}) : Promise.resolve({ error: null });
        },
      };
      c.auth.signOut = (o) => {
        calls.push(o && o.scope);
        return server === 'silent' ? new Promise(() => {}) : Promise.resolve({ error: null });
      };
      return c;
    });
    await A.ready();
    assert.equal(A.state().status, 'SIGNED_IN');
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const out = A.signOut();
    for (let i = 0; i < 5; i++) {
      await new Promise((r) => setImmediate(r));
      t.mock.timers.tick(3000);
    }
    assert.deepEqual(await out, { ok: true }, server);
    t.mock.timers.reset();
    assert.deepEqual(calls, ['tok:global', 'local'], server);
    assert.equal(A.state().status, 'SIGNED_OUT', server);
  }
});

// ---- SYS-SHARE-24: several clubs, one role in each, one active club
function memoryStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}
function clubsClient() {
  const c = fakeClient();
  c.from = (table) => {
    const rows =
      table === 'clubs'
        ? [
            { id: 'club-2', name: 'Antibes VB', kind: 'CLUB' },
            { id: 'club-1', name: 'Personal', kind: 'PERSONAL' },
          ]
        : [
            { club_id: 'club-1', role: 'ADMIN' },
            { club_id: 'club-2', role: 'SCORER' },
          ];
    const q = {
      select: () => q,
      eq: () => q,
      limit: async () => ({ data: [rows[1]] }),
      then: (f) => f({ data: rows }),
    };
    return q;
  };
  return c;
}

test('the account lists its clubs with its role in each, the personal environment first', async () => {
  globalThis.localStorage = memoryStorage();
  const A = load({ url: 'u', key: 'k' });
  A.use(() => clubsClient());
  await A.signIn('a@x.fr', 'password1');
  const list = await A.clubs();
  assert.deepEqual(
    list.map((c) => [c.id, c.kind, c.role]),
    [
      ['club-1', 'PERSONAL', 'ADMIN'],
      ['club-2', 'CLUB', 'SCORER'],
    ]
  );
  assert.deepEqual(A.cachedClubs(), list, 'kept for a start without network');
});

test('the active club is the personal environment until another one is chosen, and only a club of the account', async () => {
  globalThis.localStorage = memoryStorage();
  const A = load({ url: 'u', key: 'k' });
  A.use(() => clubsClient());
  await A.signIn('a@x.fr', 'password1');
  await A.clubs();
  assert.equal(await A.activeClubId(), 'club-1');
  const seen = [];
  A.onChange((s) => seen.push(s.status));
  assert.equal(A.setActiveClub('club-2'), true);
  assert.equal(await A.activeClubId(), 'club-2');
  assert.equal(A.cachedClubId(), 'club-2');
  assert.ok(seen.length, 'the screens are told');
  A.setActiveClub('club-gone');
  assert.equal(await A.activeClubId(), 'club-1', 'a club the account left falls back to the personal environment');
  await A.signOut();
  assert.equal(A.cachedClubId(), null, 'no club without an account');
});

test('account deletion: the preview is read, LAST_ADMIN is named, a success signs out locally', async () => {
  const A = load({ url: 'u', key: 'k' });
  const calls = [];
  let answer = { data: null };
  let scope = null;
  A.use(() => {
    const c = fakeClient({ session: { user: { id: 'u1', email: 'a@x.fr' } } });
    c.rpc = async (name) => {
      calls.push(name);
      if (name === 'account_deletion_preview')
        return { data: { blockingClubs: [{ id: 'c1', name: 'Club' }], erasedMatches: 2, keptMatches: 5 } };
      return answer;
    };
    c.auth.signOut = async (o) => {
      scope = o && o.scope;
      return {};
    };
    return c;
  });
  await A.ready();
  assert.deepEqual(await A.deletionPreview(), {
    ok: true,
    blockingClubs: [{ id: 'c1', name: 'Club' }],
    erasedMatches: 2,
    keptMatches: 5,
  });
  answer = { error: { message: 'LAST_ADMIN' } };
  assert.deepEqual(await A.deleteAccount(), { ok: false, error: 'LAST_ADMIN' });
  assert.equal(A.state().status, 'SIGNED_IN');
  answer = { data: null };
  assert.deepEqual(await A.deleteAccount(), { ok: true });
  assert.equal(scope, 'local');
  assert.equal(A.state().status, 'SIGNED_OUT');
  assert.deepEqual(calls, ['account_deletion_preview', 'delete_my_account', 'delete_my_account']);
});

test('account deletion signed out: refused without a call', async () => {
  const A = load({ url: 'u', key: 'k' });
  A.use(() => fakeClient());
  assert.deepEqual(await A.deleteAccount(), { ok: false, error: 'SIGNED_OUT' });
  assert.deepEqual(await A.deletionPreview(), { ok: false, error: 'SIGNED_OUT' });
});

test('a link by e-mail: signInWithOtp with the page to come back to, a new address creates the account', async () => {
  const A = load({ url: 'u', key: 'k' });
  let sent = null;
  A.use(() => {
    const c = fakeClient();
    c.auth.signInWithOtp = async (o) => {
      sent = o;
      return { data: {} };
    };
    return c;
  });
  assert.deepEqual(await A.sendLink('fan@x.fr', 'https://site/spectator.html'), { ok: true });
  assert.deepEqual(sent, {
    email: 'fan@x.fr',
    options: { emailRedirectTo: 'https://site/spectator.html', shouldCreateUser: true },
  });
  A.use(() => {
    const c = fakeClient();
    c.auth.signInWithOtp = async () => ({ error: { message: 'Email rate limit exceeded' } });
    return c;
  });
  assert.deepEqual(await A.sendLink('fan@x.fr', 'x'), { ok: false, error: 'Email rate limit exceeded' });
  const B = load({ url: 'u', key: '' });
  assert.deepEqual(await B.sendLink('fan@x.fr', 'x'), { ok: false, error: 'UNCONFIGURED' });
});

test('back from the e-mail link: the code leaves the address, the « # » of a share link stays', async () => {
  const seen = [];
  globalThis.location = { pathname: '/spectator.html', search: '?code=abc&x=1', hash: '#share=t' };
  globalThis.history = { state: null, replaceState: (s, t, url) => seen.push(url) };
  try {
    const A = load({ url: 'u', key: 'k' });
    A.use(() => fakeClient({ session: { user: { id: 'u1', email: 'a@x.fr' } } }));
    await A.ready();
    assert.deepEqual(seen, ['/spectator.html?x=1#share=t']);
  } finally {
    delete globalThis.location;
    delete globalThis.history;
  }
});

test('the account client uses PKCE so the e-mail link comes back as « ?code= »', () => {
  const A = load({ url: 'https://p.supabase.co', key: 'k' });
  let options = null;
  globalThis.supabase = {
    createClient: (u, k, o) => {
      options = o;
      return fakeClient();
    },
  };
  try {
    A.use(null);
    A.client();
    assert.equal(options.auth.flowType, 'pkce');
    assert.equal(options.auth.detectSessionInUrl, true);
  } finally {
    delete globalThis.supabase;
  }
});

test('forgot password: the reset e-mail is asked, the link comes back in recovery, the new password ends it', async () => {
  const A = load({ url: 'u', key: 'k' });
  const asked = [];
  let handler = null;
  const client = fakeClient();
  client.auth.onAuthStateChange = (fn) => {
    handler = fn;
  };
  client.auth.resetPasswordForEmail = async (email, o) => {
    asked.push([email, o.redirectTo]);
    return { data: {} };
  };
  client.auth.updateUser = async (u) => {
    asked.push(['update', u.password]);
    return { data: { user: { id: 'u1' } } };
  };
  A.use(() => client);
  assert.deepEqual(await A.resetPassword('a@x.fr', 'https://app/'), { ok: true });
  assert.deepEqual(asked[0], ['a@x.fr', 'https://app/']);
  handler('PASSWORD_RECOVERY', { user: { id: 'u1', email: 'a@x.fr' } });
  assert.deepEqual(A.state(), { status: 'SIGNED_IN', email: 'a@x.fr', recovery: true });
  assert.deepEqual(await A.updatePassword('nouveau123'), { ok: true });
  assert.deepEqual(asked[1], ['update', 'nouveau123']);
  assert.equal(A.state().recovery, undefined);
});

test('forgot password: an error of the server is passed on; cancelling keeps the account signed in', async () => {
  const A = load({ url: 'u', key: 'k' });
  let handler = null;
  const client = fakeClient();
  client.auth.onAuthStateChange = (fn) => {
    handler = fn;
  };
  client.auth.resetPasswordForEmail = async () => ({ error: { message: 'rate limit' } });
  A.use(() => client);
  assert.deepEqual(await A.resetPassword('a@x.fr', 'https://app/'), { ok: false, error: 'rate limit' });
  handler('PASSWORD_RECOVERY', { user: { id: 'u1', email: 'a@x.fr' } });
  A.endRecovery();
  assert.deepEqual(A.state(), { status: 'SIGNED_IN', email: 'a@x.fr' });
  assert.deepEqual(await load({ url: 'u', key: '' }).updatePassword('nouveau123'), {
    ok: false,
    error: 'UNCONFIGURED',
  });
});

test('an address not confirmed: one code whatever the wording, no session; the e-mail can be sent again', async () => {
  for (const error of [{ code: 'email_not_confirmed', message: 'x' }, { message: 'Email not confirmed' }]) {
    const A = load({ url: 'u', key: 'k' });
    A.use(() => fakeClient({ signIn: { error } }));
    assert.deepEqual(await A.signIn('a@x.fr', 'password1'), { ok: false, error: A.UNCONFIRMED });
    assert.equal(A.state().status, 'SIGNED_OUT');
  }
  const A = load({ url: 'u', key: 'k' });
  const c = fakeClient();
  let asked = null;
  c.auth.resend = async (o) => ((asked = o), {});
  A.use(() => c);
  assert.deepEqual(await A.resendConfirmation('a@x.fr', 'https://x/connexion.html'), { ok: true });
  assert.deepEqual(asked, {
    type: 'signup',
    email: 'a@x.fr',
    options: { emailRedirectTo: 'https://x/connexion.html' },
  });
});

test('confirmed in another browser: back on the page, the sign-in is tried again with what was typed, in memory only', async () => {
  const A = load({ url: 'u', key: 'k' });
  const over = { signIn: { error: { message: 'Email not confirmed' } } };
  const c = fakeClient(over);
  let tries = 0;
  const signIn = c.auth.signInWithPassword;
  c.auth.signInWithPassword = (o) => (tries++, signIn(o));
  A.use(() => c);
  await A.retryHeld();
  assert.equal(tries, 0, 'nothing waits');
  await A.signUp('a@x.fr', 'password1');
  assert.equal((await A.retryHeld()).error, A.UNCONFIRMED);
  assert.equal(A.signedIn(), false);
  over.signIn = null; // the link of the e-mail has been opened
  await A.retryHeld();
  assert.equal(A.signedIn(), true);
  await A.signOut();
  await A.retryHeld();
  assert.equal(tries, 2, 'never again after the sign-in');
});

test('an existing account with another password: the sign-in is not tried again and again', async () => {
  const A = load({ url: 'u', key: 'k' });
  const c = fakeClient({ signIn: { error: { message: 'Invalid login credentials' } } });
  let tries = 0;
  const signIn = c.auth.signInWithPassword;
  c.auth.signInWithPassword = (o) => (tries++, signIn(o));
  A.use(() => c);
  await A.signUp('a@x.fr', 'password1');
  await A.retryHeld();
  await A.retryHeld();
  assert.equal(tries, 1);
});

test('a sign-up sends a random token; the server confirms by it: signed in with what was typed, or the password asked', async () => {
  const kept = {};
  globalThis.localStorage = {
    getItem: (k) => (k in kept ? kept[k] : null),
    setItem: (k, v) => (kept[k] = String(v)),
    removeItem: (k) => delete kept[k],
  };
  try {
    const make = (over) => {
      const c = fakeClient(over);
      c.data = false;
      c.asked = [];
      c.rpc = async (name, a) => (c.asked.push([name, a.p_token]), { data: c.data });
      const signUp = c.auth.signUp;
      c.auth.signUp = (o) => ((c.sent = o), signUp(o));
      return c;
    };
    const A = load({ url: 'u', key: 'k' });
    const c = make();
    A.use(() => c);
    await A.signUp(' a@x.fr ', 'password1');
    const token = c.sent.options.data.signup_token;
    assert.match(token, /^[0-9a-f]{64}$/);
    assert.ok(!JSON.stringify(kept).includes('password1'), 'the password is never kept');
    assert.equal(await A.checkPending(), false);
    assert.equal(A.pendingConfirmed(), false);
    // The application is opened again: the password is gone, the token is kept.
    const B = load({ url: 'u', key: 'k' });
    const d = make();
    d.data = true;
    B.use(() => d);
    await B.ready();
    assert.equal(await B.checkPending(), true);
    assert.deepEqual(d.asked[0], ['signup_confirmed', token]);
    assert.equal(B.pendingConfirmed(), true, 'the password is asked');
    assert.equal(B.signedIn(), false);
    // The page of the sign-up, still open: signed in by itself.
    c.data = true;
    await A.checkPending();
    assert.equal(A.signedIn(), true);
    assert.deepEqual(Object.keys(kept), [], 'nothing left on the device');
  } finally {
    delete globalThis.localStorage;
  }
});

test('language of the e-mails: kept in the account at sign-up, by a link and when the app speaks another one', async () => {
  globalThis.VolleyI18n = { lang: () => 'de' };
  try {
    const A = load({ url: 'u', key: 'k' });
    const sent = [];
    let handler = null;
    const client = fakeClient();
    client.auth.onAuthStateChange = (fn) => {
      handler = fn;
    };
    client.auth.signUp = async (o) => {
      sent.push(['signUp', o.options.data]);
      return { data: { user: { id: 'u1' }, session: null } };
    };
    client.auth.signInWithOtp = async (o) => {
      sent.push(['otp', o.options.data]);
      return { data: {} };
    };
    client.auth.updateUser = async (u) => {
      sent.push(['update', u.data]);
      return { data: {} };
    };
    A.use(() => client);
    await A.signUp('a@x.fr', 'password1');
    assert.equal(sent[0][1].lang, 'de');
    assert.ok(sent[0][1].signup_token);
    await A.sendLink('a@x.fr', 'https://app/');
    assert.deepEqual(sent[1], ['otp', { lang: 'de' }]);
    handler('SIGNED_IN', { user: { id: 'u1', email: 'a@x.fr', user_metadata: { lang: 'fr' } } });
    handler('TOKEN_REFRESHED', { user: { id: 'u1', email: 'a@x.fr', user_metadata: { lang: 'fr' } } });
    await new Promise((r) => setImmediate(r));
    assert.deepEqual(
      sent.filter((s) => s[0] === 'update'),
      [['update', { lang: 'de' }]],
      'written once'
    );
    handler('SIGNED_IN', { user: { id: 'u2', email: 'b@x.fr', user_metadata: { lang: 'de' } } });
    assert.equal(sent.filter((s) => s[0] === 'update').length, 1, 'nothing to write when it is already kept');
  } finally {
    delete globalThis.VolleyI18n;
  }
});

test('language of the e-mails: nothing written without a language, nor during a password reset', async () => {
  const A = load({ url: 'u', key: 'k' });
  const sent = [];
  let handler = null;
  const client = fakeClient();
  client.auth.onAuthStateChange = (fn) => {
    handler = fn;
  };
  client.auth.updateUser = async (u) => {
    sent.push(u);
    return { data: {} };
  };
  A.use(() => client);
  A.client();
  handler('SIGNED_IN', { user: { id: 'u1', email: 'a@x.fr' } });
  globalThis.VolleyI18n = { lang: () => 'it' };
  try {
    handler('PASSWORD_RECOVERY', { user: { id: 'u1', email: 'a@x.fr' } });
    assert.deepEqual(sent, []);
  } finally {
    delete globalThis.VolleyI18n;
  }
});
