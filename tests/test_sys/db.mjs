// TEST_SYS only: the few checks and grants that need the database itself. The connection string is read from
// YOUR environment ($env:SUPABASE_DB_URL, as for pgTAP), never stored, never printed.
//   node tests/test_sys/db.mjs admin-add    sys-<run>-paul@example.com   makes a fictional account platform administrator
//   node tests/test_sys/db.mjs admin-remove sys-<run>-paul@example.com   takes it back (always done at the end of the test)
//   node tests/test_sys/db.mjs notification <match uuid>                  prints { queued, endpoints } as JSON
// Refuses any address that is not a fictional TEST_SYS account, so it can never touch a real user.
import pg from 'pg';

const [action, arg] = process.argv.slice(2);
const E2E = /^sys-[0-9a-f]{10}-[a-z]+@example\.com$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const ok =
  (['admin-add', 'admin-remove'].includes(action) && E2E.test(arg || '')) ||
  (action === 'notification' && UUID.test(arg || ''));
if (!ok) {
  console.error('usage: admin-add|admin-remove sys-<run>-<name>@example.com | notification <match uuid>');
  process.exit(2);
}
const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error('SUPABASE_DB_URL is not set.');
  process.exit(3);
}
const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await client.connect();
try {
  if (action === 'admin-add')
    await client.query(
      'insert into public.platform_admins (user_id) select id from auth.users where email = $1 on conflict do nothing',
      [arg]
    );
  else if (action === 'admin-remove')
    await client.query(
      'delete from public.platform_admins where user_id = (select id from auth.users where email = $1)',
      [arg]
    );
  else {
    // The devices a notification of this match goes to, whether or not it was already sent (same join as
    // notification_targets, without its « not sent yet » condition, so the check does not race the webhook).
    const q = await client.query('select count(*)::int as n from public.match_notifications where match_id = $1', [
      arg,
    ]);
    const t = await client.query(
      `select p.endpoint from public.matches m
         join public.club_teams t on t.id = m.team_id and t.followable
         join public.team_follows f on f.team_id = t.id
         join public.club_subscriptions s on s.club_id = t.club_id and s.user_id = f.user_id
         join public.push_subscriptions p on p.user_id = f.user_id
       where m.id = $1`,
      [arg]
    );
    console.log(JSON.stringify({ queued: q.rows[0].n, endpoints: t.rows.map((r) => r.endpoint) }));
  }
} finally {
  await client.end();
}
