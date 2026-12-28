// Pure parts of supabase/setup-push.mjs (Web Push setup in one command, SYS-SERVER-36): the VAPID key pair, the
// webhook secret, the SQL of the database webhook, the new text of js/push-config.js. No network, no file: unit tested
// in tests/unit/setup-push.test.js.
import { generateKeyPairSync, randomBytes } from 'node:crypto';

const b64url = (buffer) => Buffer.from(buffer).toString('base64url');

// A VAPID pair as web-push wants it: the public key is the uncompressed P-256 point (65 bytes, 0x04 || x || y), the
// private key the 32-byte scalar, both in base64url.
export function vapidKeys() {
  const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const jwk = privateKey.export({ format: 'jwk' });
  const x = Buffer.from(jwk.x, 'base64url'),
    y = Buffer.from(jwk.y, 'base64url');
  return { publicKey: b64url(Buffer.concat([Buffer.from([4]), x, y])), privateKey: jwk.d };
}

export const webhookSecret = () => randomBytes(32).toString('base64url');

// The subject web-push sends to the push services: a mailto: or an https: address of the publisher.
export function validSubject(value) {
  return /^mailto:[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value || '') || /^https:\/\/\S+$/.test(value || '');
}

// The public key already in js/push-config.js, or ''.
export function configuredKey(configText) {
  const match = /vapidPublicKey:\s*'([^']*)'/.exec(configText);
  return match ? match[1] : '';
}

export function withPublicKey(configText, publicKey) {
  if (!/^[A-Za-z0-9_-]{87}$/.test(publicKey)) throw new Error('Not a VAPID public key');
  if (!/vapidPublicKey:\s*'[^']*'/.test(configText)) throw new Error('No vapidPublicKey in js/push-config.js');
  return configText.replace(/vapidPublicKey:\s*'[^']*'/, `vapidPublicKey: '${publicKey}'`);
}

// The database webhook of GUIDE_SUPABASE §5.6, as SQL: the trigger the dashboard creates (« Database › Webhooks »), on
// INSERT of match_notifications, calling the function with the secret header. Replaced if it is already there.
export function webhookSql(ref, secret) {
  if (!/^[a-z0-9]{20}$/.test(ref)) throw new Error('Not a project ref');
  if (!/^[A-Za-z0-9_-]{20,}$/.test(secret)) throw new Error('Not a webhook secret');
  const url = `https://${ref}.supabase.co/functions/v1/notify-match-start`;
  const headers = JSON.stringify({ 'Content-Type': 'application/json', 'x-webhook-secret': secret });
  return [
    'drop trigger if exists notify_match_start on public.match_notifications;',
    'create trigger notify_match_start after insert on public.match_notifications for each row',
    `  execute function supabase_functions.http_request('${url}', 'POST', '${headers}', '{}', '5000');`,
  ].join('\n');
}

export const WEBHOOKS_READY_SQL = "select to_regproc('supabase_functions.http_request') is not null as ready";
