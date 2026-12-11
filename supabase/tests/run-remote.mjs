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

const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await client.connect();
let failed = 0;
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
