// Web Push setup in one command (SYS-SERVER-36, GUIDE_SUPABASE §5.6), WITHOUT the Supabase CLI and without any key
// passing through a file of the repository or the chat:
//   1. a VAPID key pair made here (node:crypto), unless js/push-config.js already has a public key (--new-keys forces
//      a new pair: the devices that subscribed with the old one must then subscribe again);
//   2. the secrets of the function, sent through the Management API: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT,
//      WEBHOOK_SECRET (a new random one at each run);
//   3. the public key written into js/push-config.js (the only key that enters the repository: commit it);
//   4. the function notify-match-start deployed (supabase/deploy-function.mjs);
//   5. the database webhook on INSERT of match_notifications, with the same WEBHOOK_SECRET.
// The private key and the webhook secret are never printed.
//
// PowerShell, in the terminal (values typed by the user):
//   $env:SUPABASE_ACCESS_TOKEN = "sbp_…"        (dashboard › Account › Access Tokens; revoke it afterwards)
//   $env:VAPID_SUBJECT = "mailto:…"             (an address of the publisher, sent to the push services)
//   $env:SUPABASE_PROJECT_REF = "…"             (optional; the test project by default)
//   node supabase/setup-push.mjs                (says what it would do, changes nothing)
//   node supabase/setup-push.mjs --yes          (does it)
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import {
  vapidKeys,
  webhookSecret,
  validSubject,
  configuredKey,
  withPublicKey,
  webhookSql,
  WEBHOOKS_READY_SQL,
} from './setup-push-core.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const configPath = join(root, 'js', 'push-config.js');
const args = process.argv.slice(2);
const apply = args.includes('--yes'),
  newKeys = args.includes('--new-keys');
const ref = (process.env.SUPABASE_PROJECT_REF || 'ihnbrgiidyrejisvcysj').trim();
const token = (process.env.SUPABASE_ACCESS_TOKEN || '').trim();
const subject = (process.env.VAPID_SUBJECT || '').trim();
const api = `https://api.supabase.com/v1/projects/${ref}`;

function stop(message) {
  console.error(message);
  process.exit(2);
}

async function call(path, body) {
  const response = await fetch(api + path, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${path} refused (${response.status}): ${text.slice(0, 300)}`);
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

const config = readFileSync(configPath, 'utf8');
const existing = configuredKey(config);
const makeKeys = newKeys || !existing;
console.log(`Project ${ref}.`);
console.log(
  makeKeys
    ? `1. New VAPID key pair${existing ? ' (replaces the key of js/push-config.js: devices subscribe again)' : ''}.`
    : '1. VAPID keys kept (js/push-config.js has a public key; --new-keys for a new pair).'
);
console.log(`2. Secrets: ${makeKeys ? 'VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, ' : ''}VAPID_SUBJECT, WEBHOOK_SECRET.`);
console.log(`3. js/push-config.js: ${makeKeys ? 'the new public key' : 'unchanged'}.`);
console.log('4. Function notify-match-start deployed.');
console.log('5. Database webhook on INSERT of match_notifications.');
if (!apply) {
  console.log('Nothing sent. Add --yes to do it.');
  process.exit(0);
}
if (!token) stop('SUPABASE_ACCESS_TOKEN is not set.');
if (!validSubject(subject)) stop('VAPID_SUBJECT must be « mailto:address » or an https:// address.');

try {
  const ready = await call('/database/query', { query: WEBHOOKS_READY_SQL });
  if (!(Array.isArray(ready) && ready[0] && ready[0].ready))
    stop(
      'The database webhooks are not enabled on this project: dashboard › Database › Webhooks › « Enable webhooks », ' +
        'then run this again. Nothing was changed.'
    );

  const keys = makeKeys ? vapidKeys() : null;
  const secret = webhookSecret();
  const secrets = [
    { name: 'VAPID_SUBJECT', value: subject },
    { name: 'WEBHOOK_SECRET', value: secret },
  ];
  if (keys)
    secrets.push(
      { name: 'VAPID_PUBLIC_KEY', value: keys.publicKey },
      { name: 'VAPID_PRIVATE_KEY', value: keys.privateKey }
    );
  await call('/secrets', secrets);
  console.log(`2. Secrets set: ${secrets.map((s) => s.name).join(', ')}.`);

  if (keys) {
    writeFileSync(configPath, withPublicKey(config, keys.publicKey));
    console.log('3. js/push-config.js has the new public key (commit it).');
  }

  const deploy = spawnSync(
    process.execPath,
    [join(root, 'supabase', 'deploy-function.mjs'), 'notify-match-start', '--yes'],
    {
      cwd: root,
      stdio: 'inherit',
      env: process.env,
    }
  );
  if (deploy.status !== 0) throw new Error('deployment of notify-match-start failed (above)');

  await call('/database/query', { query: webhookSql(ref, secret) });
  console.log('5. Webhook notify_match_start in place.');
  console.log('Done. Next: GUIDE_SUPABASE §5.6 step 6 (« Me notifier » on a device), then SYS-MANUAL-TESTS §3 and §6.');
} catch (error) {
  console.error(`Stopped: ${error.message}. Running it again is safe (a new webhook secret is set each time).`);
  process.exit(1);
}
