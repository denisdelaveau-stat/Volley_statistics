// Core of the Web Push setup (supabase/setup-push-core.mjs, SYS-SERVER-36): a VAPID pair that signs and verifies, the
// public key written into js/push-config.js, the SQL of the database webhook.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '..', '..');
const load = () => import(pathToFileURL(path.join(ROOT, 'supabase', 'setup-push-core.mjs')).href);

test('the VAPID pair is a P-256 pair in the web-push format and its halves match', async () => {
  const core = await load();
  const { publicKey, privateKey } = core.vapidKeys();
  const point = Buffer.from(publicKey, 'base64url');
  assert.equal(point.length, 65);
  assert.equal(point[0], 4);
  assert.equal(Buffer.from(privateKey, 'base64url').length, 32);
  const jwk = {
    kty: 'EC',
    crv: 'P-256',
    x: point.subarray(1, 33).toString('base64url'),
    y: point.subarray(33).toString('base64url'),
  };
  const signature = crypto.sign(
    'sha256',
    Buffer.from('vh'),
    crypto.createPrivateKey({ key: { ...jwk, d: privateKey }, format: 'jwk' })
  );
  assert.ok(crypto.verify('sha256', Buffer.from('vh'), crypto.createPublicKey({ key: jwk, format: 'jwk' }), signature));
  assert.notEqual(core.vapidKeys().publicKey, publicKey);
});

test('the public key goes into js/push-config.js and only there', async () => {
  const core = await load();
  const config = fs.readFileSync(path.join(ROOT, 'js', 'push-config.js'), 'utf8');
  const { publicKey } = core.vapidKeys();
  const next = core.withPublicKey(config, publicKey);
  assert.equal(core.configuredKey(next), publicKey);
  assert.equal(next.replace(publicKey, ''), config.replace(/vapidPublicKey:\s*'[^']*'/, "vapidPublicKey: ''"));
  assert.throws(() => core.withPublicKey(config, 'short'));
  assert.equal(core.configuredKey("{ vapidPublicKey: '' }"), '');
});

test('the webhook SQL replaces the trigger and carries the secret header to the function', async () => {
  const core = await load();
  const secret = core.webhookSecret();
  assert.match(secret, /^[A-Za-z0-9_-]{43}$/);
  const sql = core.webhookSql('ihnbrgiidyrejisvcysj', secret);
  assert.match(sql, /^drop trigger if exists notify_match_start on public\.match_notifications;/);
  assert.match(sql, /after insert on public\.match_notifications for each row/);
  assert.ok(sql.includes("'https://ihnbrgiidyrejisvcysj.supabase.co/functions/v1/notify-match-start', 'POST'"));
  assert.ok(sql.includes(`"x-webhook-secret":"${secret}"`));
  assert.throws(() => core.webhookSql("x'; drop table t; --", secret));
  assert.throws(() => core.webhookSql('ihnbrgiidyrejisvcysj', "a'b"));
});

test('the subject is a mailto: or an https: address', async () => {
  const core = await load();
  assert.ok(core.validSubject('mailto:contact@example.org'));
  assert.ok(core.validSubject('https://example.org'));
  assert.ok(!core.validSubject(''));
  assert.ok(!core.validSubject('contact@example.org'));
});
