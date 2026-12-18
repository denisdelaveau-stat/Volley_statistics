// TEST_SYS only: the few checks and grants that need the database itself. The connection string is read from
// YOUR environment ($env:SUPABASE_DB_URL, as for pgTAP), never stored, never printed.
//   node tests/test_sys/db.mjs admin-add    sys-<run>-paul@example.com   makes a fictional account platform administrator
//   node tests/test_sys/db.mjs admin-remove sys-<run>-paul@example.com   takes it back (always done at the end of the test)
//   node tests/test_sys/db.mjs notification <match uuid>                  prints { queued, endpoints } as JSON
//   node tests/test_sys/db.mjs cleanup [<run>] [--yes]                    the fictional accounts of TEST_SYS (all of
//        them, or those of one run: the 6 hex digits after « sys- »), the clubs they alone are in, with their
//        matches, teams, players, links and subscriptions. Without --yes it only counts. Never a real account: only
//        sys-<10 hex>-<name>@example.com, and a club is kept as soon as one real account is a member.
// Refuses any address that is not a fictional TEST_SYS account, so it can never touch a real user.
import pg from 'pg';

const [action, arg] = process.argv.slice(2);
const E2E = /^sys-[0-9a-f]{10}-[a-z]+@example\.com$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const RUN = /^[0-9a-f]{6}$/;
const rest = process.argv.slice(3);
const yes = rest.includes('--yes');
const runArg = rest.find((a) => a !== '--yes');
const ok =
  (['admin-add', 'admin-remove'].includes(action) && E2E.test(arg || '')) ||
  (action === 'notification' && UUID.test(arg || '')) ||
  (action === 'cleanup' && (!runArg || RUN.test(runArg)));
if (!ok) {
  console.error(
    'usage: admin-add|admin-remove sys-<run>-<name>@example.com | notification <match uuid> | cleanup [<run>] [--yes]'
  );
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
  else if (action === 'cleanup') await cleanup(runArg ? `^sys-${runArg}[0-9a-f]{4}-[a-z]+@example\\.com$` : E2E.source);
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

// One transaction: the fictional accounts, then the clubs created by them (or by an account already gone) that no
// real account is a member of. Deleting a club takes its matches, events, teams, players, links and subscriptions
// (on delete cascade); deleting an account takes its profile, follows, devices and memberships.
async function cleanup(pattern) {
  await client.query('begin');
  try {
    await client.query('create temp table t_users on commit drop as select id from auth.users where email ~ $1', [
      pattern,
    ]);
    await client.query(
      `create temp table t_clubs on commit drop as
         select c.id from public.clubs c
         where (c.created_by is null or c.created_by in (select id from t_users))
           and not exists (select 1 from public.club_members m
                           where m.club_id = c.id and m.user_id not in (select id from t_users))`
    );
    const n = (
      await client.query(
        `select (select count(*) from t_users)::int as accounts, (select count(*) from t_clubs)::int as clubs,
                (select count(*) from public.matches where club_id in (select id from t_clubs))::int as matches`
      )
    ).rows[0];
    const left = (
      await client.query(
        `select c.name, c.kind from public.clubs c where c.id not in (select id from t_clubs) and c.kind = 'CLUB'
         order by c.name limit 30`
      )
    ).rows;
    console.log(`Fictional TEST_SYS accounts: ${n.accounts}; their clubs: ${n.clubs} (${n.matches} matches).`);
    console.log(
      `Clubs kept (${left.length}${left.length === 30 ? '+' : ''}): ${left.map((c) => c.name).join(', ') || '—'}`
    );
    if (!yes) {
      await client.query('rollback');
      console.log('Nothing deleted. Add --yes to delete.');
      return;
    }
    // Events are append-only; deleting whole matches uses the switch of delete_match (001) and of the account deletion (010).
    await client.query("select set_config('volleylive.deleting_match', 'on', true)");
    await client.query('delete from public.clubs where id in (select id from t_clubs)');
    await client.query('delete from auth.users where id in (select id from t_users)');
    await client.query('commit');
    console.log('Deleted.');
  } catch (e) {
    await client.query('rollback');
    throw e;
  }
}
