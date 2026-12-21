"""Stand-in for supabase-js used by the tests of the account and of the server screens (slice A2)."""


STUB = """
window.__session = null;
window.__authHandler = null;
window.__stub = { createClient: function () { return {
  auth: {
    getSession: async function () { return { data: { session: window.__session } }; },
    onAuthStateChange: function (fn) { window.__authHandler = fn; },
    signInWithPassword: async function (c) {
      if (c.password === 'wrong-pass') return { error: { message: 'Invalid login credentials' } };
      window.__session = { user: { id: 'u1', email: c.email } };
      window.__authHandler && window.__authHandler('SIGNED_IN', window.__session);
      return { data: { session: window.__session } };
    },
    signUp: async function (c) { return { data: { user: { id: 'u2' }, session: null } }; },
    resetPasswordForEmail: async function (email, o) { window.__reset = (window.__reset || []).concat([[email, o.redirectTo]]); return { data: {} }; },
    updateUser: async function (u) { window.__newPassword = u.password; return { data: { user: { id: 'u1' } } }; },
    signInWithOtp: async function (o) { window.__otp = (window.__otp || []).concat([o]); return { data: {} }; },
    signOut: async function () { window.__session = null; window.__authHandler && window.__authHandler('SIGNED_OUT', null); return {}; }
  },
  from: function () { return { select: function () { return { eq: function () { return { limit: async function () { return { data: [{ id: 'club-1' }] }; } }; } }; } }; }
}; } };
Object.defineProperty(window, 'supabase', { get: function () { return __stub; }, set: function () {}, configurable: true });
"""
