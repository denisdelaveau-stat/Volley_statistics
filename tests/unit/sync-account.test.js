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
