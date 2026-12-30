// Role (js/shared-role.js): SCORER / COACH / SPECTATOR, COACH by default, stored, applied on <html data-role>.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadBrowserScriptsWith } = require('./load-browser-scripts');

function load(stored = {}) {
  const attributes = {};
  const context = loadBrowserScriptsWith(
    {
      localStorage: {
        getItem: (key) => (key in stored ? stored[key] : null),
        setItem: (key, value) => {
          stored[key] = String(value);
        },
      },
      document: {
        documentElement: {
          setAttribute: (name, value) => {
            attributes[name] = value;
          },
          removeAttribute: (name) => {
            delete attributes[name];
          },
        },
        querySelector: () => null,
      },
    },
    'js/shared-dom.js',
    'js/shared-domain.js',
    'js/shared-role.js'
  );
  return { role: context.VolleyRole, stored, attributes };
}

test('the four roles, COACH by default, applied on the document', () => {
  const { role, attributes } = load();
  assert.deepEqual([...role.ROLES], ['scorer', 'coach', 'spectator', 'admin', 'person']);
  assert.equal(role.DEFAULT, 'coach');
  assert.equal(role.current(), 'coach');
  assert.equal(attributes['data-role'], 'coach', 'applied as soon as the module loads');
});

test('a role is stored and applied; an unknown role is refused and an unknown stored value falls back to COACH', () => {
  const { role, stored, attributes } = load();
  assert.equal(role.set('scorer'), true);
  assert.equal(attributes['data-role'], 'scorer');
  assert.equal(stored['volleyLive.role.v1'], JSON.stringify('scorer'));
  assert.equal(role.current(), 'scorer');
  assert.equal(role.set('root'), false);
  assert.equal(role.current(), 'scorer');
  assert.equal(role.set('spectator'), true);
  assert.equal(attributes['data-role'], 'spectator');
  assert.equal(load({ 'volleyLive.role.v1': JSON.stringify('root') }).role.current(), 'coach');
  assert.equal(load({ 'volleyLive.role.v1': JSON.stringify('spectator') }).attributes['data-role'], 'spectator');
});
