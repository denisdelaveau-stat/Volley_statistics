// Runs the pgTAP files of supabase/tests/database against a remote Supabase project WITHOUT Docker.
// Dev tool only. The connection string is read from the environment, never stored:
//   PowerShell:  $env:SUPABASE_DB_URL = "postgresql://postgres.<ref>:<password>@<pooler-host>:5432/postgres"
//   then:        node supabase/tests/run-remote.mjs
// Each file is wrapped in begin ... rollback (the files already start with begin; and end with rollback;).
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error('SUPABASE_DB_URL is not set.');
  process.exit(2);
}
const dir = join(dirname(fileURLToPath(import.meta.url)), 'database');
const files = readdirSync(dir)
  .filter((f) => f.endsWith('.test.sql'))
  .sort();

// The recent migrations, each with one object it creates: a test file of a migration not applied on the project
// fails with an error that does not say so (« permission denied for table clubs » for 026, CI 2026-12-23).
const PROBES = [
  ['051_account_status', "to_regprocedure('public.admin_delete_account(uuid)') is not null"],
  ['052_signup_confirmed', "to_regprocedure('public.signup_confirmed(text)') is not null"],
  [
    '049_security_pass',
    "(select prosrc from pg_proc where proname = 'set_member') like '%update public.club_members set role%'",
  ],
  ['041_no_photos', "(select prosrc from pg_proc where proname = 'admin_set_media') like '%NO_PHOTO%'"],
  ['019_club_media', "to_regprocedure('public.media_club(text)') is not null"],
  ['020_planned_matches', "to_regclass('public.planned_matches') is not null"],
  ['021_match_summaries', "to_regprocedure('public.refresh_match_summary(uuid)') is not null"],
  ['022_public_addresses', "to_regprocedure('public.slugify(text, text)') is not null"],
  ['023_club_page_v2', "to_regprocedure('public.season_start()') is not null"],
  ['024_publication_controls', "to_regprocedure('public.admin_publication(uuid)') is not null"],
  ['025_follow_club', "to_regprocedure('public.follow_public_club(uuid)') is not null"],
  [
    '026_public_logo_policy',
    "exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' " +
      "and policyname = 'club_media_public_logo' and qual like '%is_public_club_logo%')",
  ],
  ['027_official_calendar', "to_regclass('public.official_sources') is not null"],
  ['034_club_auto_registration', "to_regprocedure('public.admin_suspend_club(uuid, boolean)') is not null"],
  ['036_admin_delete_club', "to_regprocedure('public.admin_delete_club(uuid)') is not null"],
  ['037_club_members_list', "to_regprocedure('public.admin_club_members(uuid)') is not null"],
  ['038_club_match_list', "to_regprocedure('public.club_match_list(uuid)') is not null"],
  ['039_platform_stats', "to_regprocedure('public.admin_platform_stats(integer)') is not null"],
  [
    '035_club_request_dedupe',
    "exists (select 1 from pg_proc where proname = 'attach_club_requests' and prosrc like '%btrim(c.name)%')",
  ],
  [
    '033_club_live_video',
    "(select prosrc from pg_proc where proname = 'club_public_page') like '%''video'', m.video%'",
  ],
  ['032_club_public_identity', "(select prosrc from pg_proc where proname = 'club_public_page') like '%fullName%'"],
  ['031_official_weekly', "(select prosrc from pg_proc where proname = 'official_sources_due') like '%6 days%'"],
  ['030_player_licence', "to_regprocedure('public.player_licences(uuid)') is not null"],
  ['029_club_requests', "to_regclass('public.club_requests') is not null"],
  ['028_club_identity', "to_regprocedure('public.admin_create_club(text, text, text, text, boolean)') is not null"],
];

const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await client.connect();
let failed = 0;
const missing = [];
for (const [name, probe] of PROBES) {
  const ok = (await client.query(`select (${probe}) as ok`)).rows[0].ok;
  if (!ok) missing.push(name);
}
// The project reference only (never the password): it tells which Supabase project the address points to.
function projectRef(address) {
  try {
    const u = new URL(address);
    const user = decodeURIComponent(u.username || '');
    return (
      (user.match(/^postgres\.([a-z0-9]+)$/) || u.hostname.match(/^db\.([a-z0-9]+)\.supabase\.co$/) || [])[1] || '?'
    );
  } catch {
    return '?';
  }
}
if (missing.length) {
  console.error(
    '\nMigration(s) not applied on project ' +
      projectRef(url) +
      ': ' +
      missing.join(', ') +
      '. Apply them (SQL editor of that project), then run again.'
  );
  await client.end();
  process.exit(1);
}
try {
  await client.query('create extension if not exists pgtap with schema extensions');
  await client.query('set search_path = public, extensions');
  for (const f of files) {
    console.log(`\n=== ${f}`);
    const res = await client.query({ text: readFileSync(join(dir, f), 'utf8'), rowMode: 'array' });
    const sets = Array.isArray(res) ? res : [res];
    for (const r of sets) {
      for (const row of r.rows ?? []) {
        const line = String(row[0]);
        if (/^(ok|not ok|#|1\.\.)/.test(line)) {
          console.log(line);
          if (line.startsWith('not ok')) failed++;
        }
      }
    }
  }
} catch (e) {
  console.error('\nSQL error:', e.message, e.position ? `(position ${e.position})` : '', e.where ?? '');
  failed++;
  try {
    await client.query('rollback');
  } catch {
    /* ignore */
  }
} finally {
  await client.end();
}
console.log(failed ? `\n${failed} problem(s).` : '\nAll tests passed.');
process.exit(failed ? 1 : 0);
