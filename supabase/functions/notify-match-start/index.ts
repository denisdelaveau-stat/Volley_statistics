// Edge Function `notify-match-start` (slice D2, SYS-SHARE-42; final result since migration 013, SYS-SHARE-49): sends ONE
// Web Push per match and kind to the devices of the supporters who follow the team of the match and kept that kind on:
// START (the match has just started) or END (the match is over, with its result). Woken by a database webhook on INSERT
// into public.match_notifications (record.match_id, record.kind).
//
// Secrets (Supabase project secrets, typed by the project owner, never in the repository):
//   VAPID_PRIVATE_KEY, VAPID_PUBLIC_KEY, VAPID_SUBJECT (mailto: or https: contact), WEBHOOK_SECRET
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided to the function by Supabase itself.
// The notification carries the names of the teams only.
// Hardened (audit of 2026-12-19, lot A point 3): the webhook secret is compared in constant time, and the notification is
// claimed (marked sent) before it is sent, so a webhook delivered twice never sends twice (migration 018).
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3';
import { payloadFor, safeEqual } from './lib.mjs';

const need = (name: string) => {
  const v = Deno.env.get(name);
  if (!v) throw new Error('MISSING_SECRET ' + name);
  return v;
};

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method', { status: 405 });
  if (!safeEqual(req.headers.get('x-webhook-secret'), need('WEBHOOK_SECRET')))
    return new Response('forbidden', { status: 403 });
  const body = await req.json().catch(() => null);
  const matchId = body?.record?.match_id;
  const kind = body?.record?.kind === 'END' ? 'END' : 'START';
  if (!matchId || !/^[0-9a-f-]{36}$/.test(matchId)) return new Response('bad request', { status: 400 });

  webpush.setVapidDetails(need('VAPID_SUBJECT'), need('VAPID_PUBLIC_KEY'), need('VAPID_PRIVATE_KEY'));
  const db = createClient(need('SUPABASE_URL'), need('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

  // Claimed first: only one call gets the devices, a second one (webhook delivered twice) sends nothing.
  const { data, error } = await db.rpc('claim_notification', { p_match: matchId, p_kind: kind });
  if (error) return new Response('claim', { status: 500 });
  if (!data?.claimed) return new Response('already sent', { status: 200 });
  if (!data.title || !data.devices?.length) return new Response('nothing to send', { status: 200 });
  const payload = JSON.stringify(payloadFor(data, kind, matchId));

  let sent = 0;
  for (const d of data.devices) {
    try {
      await webpush.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, payload, {
        TTL: 600,
      });
      sent++;
    } catch (e) {
      // The device is gone (uninstalled, permission removed): forget it.
      if (e?.statusCode === 404 || e?.statusCode === 410)
        await db.rpc('drop_push_endpoint', { p_endpoint: d.endpoint });
    }
  }
  return new Response(JSON.stringify({ sent, kind }), { status: 200 });
});
