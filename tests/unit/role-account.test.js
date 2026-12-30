const test = require('node:test');
const assert = require('node:assert/strict');
const ra = require('../../js/role-account.js');

// UI-HOME-32: the role is given by the account, never chosen.
test('not signed in is a spectator, signed in with no staff role is a person', () => {
  assert.equal(ra.derive(false, [{ kind: 'CLUB', role: 'ADMIN' }]), 'spectator');
  assert.equal(ra.derive(true, []), 'person');
  assert.equal(ra.derive(true, [{ kind: 'PERSONAL', role: 'ADMIN' }]), 'person');
});

test('several staff roles give the highest one, the personal club is ignored', () => {
  const club = (role) => ({ kind: 'CLUB', role });
  assert.equal(ra.derive(true, [club('SCORER'), club('COACH')]), 'coach');
  assert.equal(ra.derive(true, [club('SCORER'), club('ADMIN'), club('COACH')]), 'admin');
  assert.equal(ra.derive(true, [club('SCORER')]), 'scorer');
});
