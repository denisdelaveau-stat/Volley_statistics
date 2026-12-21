// The demonstration match is downloaded only when the copy of the device does not carry DEMO_REV (match-hub.js,
// docs/specs/UI-LIBRARY.md UI-LIBRARY-19): DEMO_REV must name the content of the served file, or a changed file
// would never reach the devices.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const ROOT = path.join(__dirname, '..', '..');

test('DEMO_REV of match-hub.js names the content of the demonstration match served with the application', () => {
  const hub = fs.readFileSync(path.join(ROOT, 'match-hub.js'), 'utf8');
  const file = /DEMO_FILE = '([^']+)'/.exec(hub)[1];
  const rev = /DEMO_REV = '([0-9a-f]{12})'/.exec(hub)[1];
  const json = JSON.parse(fs.readFileSync(path.join(ROOT, 'statistics', 'data', file), 'utf8'));
  const actual = crypto.createHash('sha256').update(JSON.stringify(json)).digest('hex').slice(0, 12);
  assert.strictEqual(rev, actual, 'the demonstration match changed: set DEMO_REV to ' + actual + ' in match-hub.js');
});
