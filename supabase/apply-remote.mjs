// Applies the migrations of supabase/migrations that the remote project does not have yet, WITHOUT the Supabase CLI
// (its Windows binary can be blocked by the application control of Windows: « spawn UNKNOWN »). Dev tool only.
// Same bookkeeping as « supabase db push »: a migration « 012_invite_kit.sql » is recorded in
// supabase_migrations.schema_migrations with version « 012 » and name « invite_kit », so the CLI agrees afterwards.
// The connection string is read from the environment, never stored:
//   PowerShell:  $env:SUPABASE_DB_URL = "postgresql://postgres.<ref>:<password>@<pooler-host>:5432/postgres"
//   then:        node supabase/apply-remote.mjs          (lists what is missing, changes nothing)
//                node supabase/apply-remote.mjs --yes    (applies each missing migration in its own transaction)
//                node supabase/apply-remote.mjs --yes --baseline
//                  (the CI, SYS-FACTORY-52: the migrations up to the number in supabase/applied-baseline.txt were applied
//                  by hand in the SQL editor of the TEST project, so a missing one of them is only recorded, never run;
//                  the later ones are applied)
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error('SUPABASE_DB_URL is not set.');
  process.exit(2);
}
// Not an address (an example text, a space or a quote in front): pg would read it as a path and try a host named
// « base ». Say what is wrong without ever printing the value, which holds the password.
if (!/^postgres(ql)?:\/\//.test(url)) {
  console.error(
    'SUPABASE_DB_URL is not a database address: it must start with « postgresql:// » ' +
      `(it holds ${url.length} characters${/^[\s'"<]/.test(url) ? ' and starts with a space, a quote or « < »' : ''}). ` +
      'Copy the Session pooler URI of the project (Supabase › Connect) and set it between single quotes.'
  );
  process.exit(2);
}
const apply = process.argv.includes('--yes');
const baseline = process.argv.includes('--baseline')
  ? readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'applied-baseline.txt'), 'utf8').trim()
  : '';
const dir = join(dirname(fileURLToPath(import.meta.url)), 'migrations');
const files = readdirSync(dir)
  .filter((f) => /^\d+_.+\.sql$/.test(f))
  .sort();

const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await client.connect();
let code = 0;
try {
  await client.query('create schema if not exists supabase_migrations');
  await client.query(
    'create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text)'
  );
  const done = new Set(
    (await client.query('select version from supabase_migrations.schema_migrations')).rows.map((r) => r.version)
  );
  const missing = files.filter((f) => !done.has(f.split('_')[0]));
  if (!missing.length) {
    console.log('Nothing to apply: the project has every migration (' + files.length + ').');
  } else if (!apply) {
    console.log('Missing on the project:\n  ' + missing.join('\n  ') + '\nRun again with --yes to apply them.');
  } else {
    for (const f of missing) {
      const version = f.split('_')[0],
        name = f.slice(version.length + 1, -'.sql'.length),
        sql = readFileSync(join(dir, f), 'utf8');
      if (baseline && version <= baseline) {
        await client.query(
          'insert into supabase_migrations.schema_migrations (version, name, statements) values ($1, $2, $3)',
          [version, name, []]
        );
        console.log('Recorded ' + f + ' (applied by hand before the baseline ' + baseline + ', not run again)');
        continue;
      }
      try {
        await client.query('begin');
        await client.query(sql);
        await client.query(
          'insert into supabase_migrations.schema_migrations (version, name, statements) values ($1, $2, $3)',
          [version, name, [sql]]
        );
        await client.query('commit');
        console.log('Applied ' + f);
      } catch (e) {
        await client.query('rollback').catch(() => {});
        console.error('FAILED ' + f + ': ' + e.message + (e.position ? ' (position ' + e.position + ')' : ''));
        code = 1;
        break; // the next ones may depend on it
      }
    }
  }
} finally {
  await client.end();
}
process.exit(code);
