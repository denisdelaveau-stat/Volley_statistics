// Edge Function `notify-match-start` (slice D2, SYS-SHARE-42): sends ONE Web Push to the devices of the supporters who
// follow the team of a match that has just started. Woken by a database webhook on INSERT into public.match_notifications.
//
// Secrets (Supabase project secrets, typed by the project owner, never in the repository):
//   VAPID_PRIVATE_KEY, VAPID_PUBLIC_KEY, VAPID_SUBJECT (mailto: or https: contact), WEBHOOK_SECRET
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided to the function by Supabase itself.
// The notification carries the names of the teams only.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3';

const need = (name: string) => {
  const v = Deno.env.get(name);
  if (!v) throw new Error('MISSING_SECRET ' + name);
  return v;
};

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method', { status: 405 });
  if (req.headers.get('x-webhook-secret') !== need('WEBHOOK_SECRET')) return new Response('forbidden', { status: 403 });
  const body = await req.json().catch(() => null);
  const matchId = body?.record?.match_id;
  if (!matchId || !/^[0-9a-f-]{36}$/.test(matchId)) return new Response('bad request', { status: 400 });

  webpush.setVapidDetails(need('VAPID_SUBJECT'), need('VAPID_PUBLIC_KEY'), need('VAPID_PRIVATE_KEY'));
  const db = createClient(need('SUPABASE_URL'), need('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

  const { data, error } = await db.rpc('notification_targets', { p_match: matchId });
  if (error) return new Response('targets', { status: 500 });
  if (!data?.title || !data.devices?.length) {
    if (data?.title) await db.rpc('mark_notification_sent', { p_match: matchId });
    return new Response('nothing to send', { status: 200 });
  }
  // « Antibes U18_vs_Nice_2026-12-12 » → « Antibes U18 – Nice »
  const parts = String(data.title).split('_vs_');
  const names = parts.length > 1 ? parts[0] + ' – ' + parts[1].replace(/_\d{4}-\d{2}-\d{2}$/, '') : String(data.title);
  const payload = JSON.stringify({ title: 'Match commencé', body: names, matchId });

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
  await db.rpc('mark_notification_sent', { p_match: matchId });
  return new Response(JSON.stringify({ sent }), { status: 200 });
});
