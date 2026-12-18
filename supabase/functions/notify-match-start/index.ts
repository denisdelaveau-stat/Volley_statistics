// Edge Function `notify-match-start` (slice D2, SYS-SHARE-42; final result since migration 013, SYS-SHARE-49): sends ONE
// Web Push per match and kind to the devices of the supporters who follow the team of the match and kept that kind on:
// START (the match has just started) or END (the match is over, with its result). Woken by a database webhook on INSERT
// into public.match_notifications (record.match_id, record.kind).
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
  const kind = body?.record?.kind === 'END' ? 'END' : 'START';
  if (!matchId || !/^[0-9a-f-]{36}$/.test(matchId)) return new Response('bad request', { status: 400 });

  webpush.setVapidDetails(need('VAPID_SUBJECT'), need('VAPID_PUBLIC_KEY'), need('VAPID_PRIVATE_KEY'));
  const db = createClient(need('SUPABASE_URL'), need('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

  const { data, error } = await db.rpc('notification_targets', { p_match: matchId, p_kind: kind });
  if (error) return new Response('targets', { status: 500 });
  if (!data?.title || !data.devices?.length) {
    if (data?.title) await db.rpc('mark_notification_sent', { p_match: matchId, p_kind: kind });
    return new Response('nothing to send', { status: 200 });
  }
  // « Antibes U18_vs_Nice_2026-12-12 » → « Antibes U18 – Nice »
  const parts = String(data.title).split('_vs_');
  const home = parts[0],
    away = parts.length > 1 ? parts[1].replace(/_\d{4}-\d{2}-\d{2}$/, '') : '';
  const names = away ? home + ' – ' + away : String(data.title);
  let payload = JSON.stringify({ title: 'Match commencé', body: names, matchId, tag: 'start-' + matchId });
  if (kind === 'END') {
    // « Fin du match : Biot U15 gagne » / « Biot U15 – Nice : 3 sets à 1 (25-21, 22-25, 25-18, 25-20) »
    const r = data.result || { setsA: 0, setsB: 0, sets: [] };
    const winner = r.setsA > r.setsB ? home : r.setsB > r.setsA ? away : '';
    const points = (r.sets || []).map((x: { a: number; b: number }) => x.a + '-' + x.b).join(', ');
    payload = JSON.stringify({
      title: winner ? 'Fin du match : ' + winner + ' gagne' : 'Fin du match',
      body: names + ' : ' + r.setsA + ' sets à ' + r.setsB + (points ? ' (' + points + ')' : ''),
      matchId,
      tag: 'end-' + matchId,
    });
  }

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
  await db.rpc('mark_notification_sent', { p_match: matchId, p_kind: kind });
  return new Response(JSON.stringify({ sent, kind }), { status: 200 });
});
