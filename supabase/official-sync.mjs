// The official FFVolley calendar job (docs/specs/SYS-OFFICIAL.md, slice CO3), run once a week (Sunday evening, plus a manual first reading) by
// .github/workflows/official-sync.yml. Reads the due sources of the project of OFFICIAL_SYNC_DB_URL (migration 027).
// SWITCHED OFF until the FFVB gives its written consent: it reads nothing unless FFVB_PERMISSION is « granted »
// (SYS-OFFICIAL-01). The connection string is read from the environment, never stored.
//   PowerShell:  $env:OFFICIAL_SYNC_DB_URL = "postgresql://postgres.<ref>:<password>@<pooler-host>:5432/postgres"
//                $env:FFVB_PERMISSION = "granted"
//   then:        node supabase/official-sync.mjs
// Exit codes: 0 done (or switched off), 1 at least one source failed, 2 no connection string.
import pg from 'pg';
import { fileURLToPath } from 'node:url';
import { syncAll, loadParser } from './official-sync-core.mjs';

if (process.env.FFVB_PERMISSION !== 'granted') {
  console.log('Calendrier officiel : désactivé (pas d’accord écrit de la FFVB enregistré, FFVB_PERMISSION).');
  process.exit(0);
}
const url = process.env.OFFICIAL_SYNC_DB_URL;
if (!url) {
  console.error('OFFICIAL_SYNC_DB_URL is not set.');
  process.exit(2);
}
const F = loadParser(fileURLToPath(new URL('../js/ffv-parser.js', import.meta.url)));
const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await client.connect();
const one = async (sql, args) => (await client.query(sql, args)).rows[0]?.r;
const db = {
  due: () => one('select public.official_sources_due() as r'),
  preview: (id, label, teams) =>
    one('select public.official_record_preview($1, $2, $3::jsonb) as r', [id, label, JSON.stringify(teams)]),
  apply: (id, label, teams, fixtures, standings) =>
    one('select public.official_apply($1, $2, $3::jsonb, $4::jsonb, $5::jsonb) as r', [
      id,
      label,
      JSON.stringify(teams),
      JSON.stringify(fixtures),
      JSON.stringify(standings),
    ]),
  error: (id, code) => one('select public.official_record_error($1, $2) as r', [id, code]),
};
let report;
try {
  report = await syncAll({ F, db, log: (line) => console.log(line) });
} finally {
  await client.end().catch(() => {});
}
console.log(
  `Calendrier officiel : ${report.read} pages lues, ${report.previews} à confirmer, ${report.imports} importées, ${report.errors} erreurs.`
);
process.exit(report.errors ? 1 : 0);
